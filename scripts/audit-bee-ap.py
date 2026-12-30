#!/usr/bin/env python3
"""Build a statewide AP snapshot from the 26-Oct-2025 BEE list; keep suspect pins out.
Usage: python scripts/audit-bee-ap.py BEE.pdf data/bee-stations.json.gz data/bee-ap-quarantine.json
Requires PyMuPDF. The BEE PDF's first 28 page tables list Andhra Pradesh (the
first page starts Andaman and Nicobar; p28 ends Arunachal Pradesh). Row-level
coordinates are reported by BEE, NOT verified live availability. The boundary
review recorded in the exceptions below used Natural Earth 1:10m admin-1 AP
and a second India boundary dataset; obvious contradictions are not relocated.
"""
import argparse, collections, gzip, hashlib, json, re
from pathlib import Path

PDF='https://beeindia.gov.in/WriteReadData/RTF1984/EV_PCS_Data_29277.pdf'
INDEX='https://www.beeindia.gov.in/show_content.php?lang=1&level=2&lid=67&ls_id=345'
DATA_DATE='2025-10-26'
RETRIEVAL='2026-12-30T17:26:00Z'
TENDER='https://www.nredcap.in/PDFs/2026/v2_Final_RfP_PM_E_DRIVE_Phase_1.pdf'
OPERATIONAL='https://sansad.in/getFile/annex/271/AU1524_9Xnn89.pdf?source=pqars'
# Pairs are from BEE, with a coordinate quality issue confirmed by AP boundary review.
QUARANTINE={
 ('iocl',19.594907,75.792074):'Krishna district address, but published coordinates lie far outside AP in Maharashtra.',
 ('hpcl',13.322188,79.983130):'Nagari address conflicts with coordinates outside AP near Uthukkottai. Exact retail outlet cannot be established from this row.',
 ('hpcl',17.205900,82.527517):'Tuni address conflicts with coordinates outside state coastline. HPCL official list contains several different Tuni sites; cannot infer which is this 7 kW row.',
}
CAUTION={('iocl',17.18835,80.99464),('iocl',16.29242,81.25989),('bpcl',17.71385,83.265139),('bpcl',13.108591,79.222558)}
OLD_STATE_ERRORS={('iocl',17.45568,78.48328),('iocl',17.340555,78.563666),('reil',17.444874,78.433066)}

# Generic source strings retain unspecified connector variants, never guess one.
TYPES={'CCS-II':['CCS2'],'CCS':['CCS (variant unspecified)'],'Type-II AC':['Type 2'],'Type II':['Type 2'],'Bharat AC':['Bharat AC (variant unspecified)'],'Bharat AC-001':['Bharat AC001'],'Bharat DC-001':['Bharat DC001'],'LEV AC Charge point':['LEV AC'],'LEV DC Charge Point (IS-17017-2-7)':['LEV DC'],'LEV DC Charge Point (IS-17017-2-6)':['LEV DC'],'LEV DC':['LEV DC'],'Combo (CCS-II+CHAdeMO)':['CCS2','CHAdeMO']}

def tidy(value):return re.sub(r'\s+',' ',value or '').strip()
def readable(value):return value and not any((ord(c)<32 and c not in '\n\r\t') or c=='\ufffd' or ord(c)>127 for c in value)
def num(v):
 try:return float(v)
 except (TypeError,ValueError):return None

def rawkey(op,lat,lon):return (op.casefold(),lat,lon)
def idkey(op,lat,lon):return (round(lat,5),round(lon,5),op.casefold())
def stableid(k):return 'bee-'+hashlib.sha1(str(k).encode()).hexdigest()[:12]

def get_rows(pdf):
 import fitz
 with fitz.open(pdf) as doc:
  rows=[]
  for i in range(28):
   tables=doc[i].find_tables(strategy='lines').tables
   for table in tables:
    if table.col_count!=12:continue
    for row in table.extract():
     if tidy(row[2])=='Andhra Pradesh':rows.append([i+1,row])
  return rows

def build(rows, previous):
 old={idkey(s['operator'],s['lat'],s['lon']):s for s in previous}
 records={};quarantine=[];summary=collections.Counter();old_errors=set()
 for page,row in rows:
  op,ownership,state,district,city,location,rawlat,rawlon,rawtype,charger_kw,connector_kw,rawcount=row
  op,ownership,state,district,city,rawtype=map(tidy,(op,ownership,state,district,city,rawtype))
  lat,lon=num(rawlat),num(rawlon)
  why=QUARANTINE.get(rawkey(op,lat,lon))
  if not why and (not op or state!='Andhra Pradesh' or lat is None or lon is None or not 12.5<=lat<=19.5 or not 76.5<=lon<=85):why='Invalid AP location or missing coordinates/operator.'
  if why:
   quarantine.append({'operator':op,'location':tidy(location),'lat':lat,'lon':lon,'sourceUrl':PDF+'#page='+str(page),'reason':why});continue
  k=idkey(op,lat,lon);previous_match=old.get(k)
  # Some cells in the government PDF have corrupt embedded font encodings.
  # Keep the verifiable city/district and coordinate, but do not fabricate text.
  source_location=tidy(location) if readable(location) else ''
  if not source_location:
   # Preserve a readable previous address only if the source text was readable.
   title=city or district
   address=', '.join(dict.fromkeys(x for x in (city,district,state) if x))
   summary['unreadable_address_rows']+=1
  else:
   short_location=re.split(r'\s*,\s*City=',source_location,maxsplit=1,flags=re.I)[0].rstrip(', ')
   title=short_location or source_location
   address=source_location
   for x in (city,district,state):
    if x and x.lower() not in address.lower():address+=', '+x
  if k not in records:
   records[k]={'id':previous_match['id'] if previous_match else stableid(k), 'name':op+' · '+title[:92], 'lat':lat,'lon':lon,'address':address,'operator':op,'state':state,'district':district,'city':city,'ownership':'government_or_psu' if ownership.lower().startswith('govt') else 'private' if ownership.lower()=='private' else 'unknown','connectors':[],'status':'unknown','source':'Bureau of Energy Efficiency (Government of India), published AP location list','sourcePage':page,'sourcePages':[page],'sourceUrl':PDF+'#page='+str(page),'sourceDataAsOf':DATA_DATE,'updatedAt':None,'openingHours':None,'access':None,'fee':None,'locationQuality':'published_coordinates_boundary_review' if rawkey(op,lat,lon) in CAUTION else 'published_coordinates','addressQuality':'source_unreadable_area_only' if not source_location else 'published_address','deploymentStatus':'listed_installation_not_live_verified'}
  r=records[k]
  if page not in r['sourcePages']:r['sourcePages'].append(page)
  if r['addressQuality']=='source_unreadable_area_only' and source_location:
   r['name']=op+' · '+title[:92];r['address']=address;r['addressQuality']='published_address'
  power=num(connector_kw);count=num(rawcount);rate=num(charger_kw)
  if not power or not 0<power<=350:power=None
  if not count or not 0<count<100 or int(count)!=count:count=None
  else:count=int(count)
  for t in TYPES.get(rawtype,[]):
   c={'type':t,'power':f'{power:g} kW' if power else None,'count':count if len(TYPES[rawtype])==1 else None,'sourceType':rawtype}
   # A combo has 2 shared connectors; do not assign total connector count to each variant.
   if not any(x['type']==t and x['power']==c['power'] for x in r['connectors']):r['connectors'].append(c)
  summary['accepted_rows']+=1
 for s in previous:
  key=rawkey(s['operator'],s['lat'],s['lon'])
  if key in OLD_STATE_ERRORS:
   quarantine.append({'previousId':s['id'],'operator':s['operator'],'location':s['address'],'lat':s['lat'],'lon':s['lon'],'sourceUrl':s['sourceUrl'],'reason':'Legacy snapshot misclassified Telangana/Hyderabad site as AP; excluded from AP list.'})
   old_errors.add(s['id'])
  elif idkey(s['operator'],s['lat'],s['lon']) not in records and key not in QUARANTINE:
   # Never silently delete previously listed private sites; reconcile explicitly.
   raise ValueError('Unreconciled previous station '+s['id'])
 out={'source':'Bureau of Energy Efficiency (India), EV Public Charging Stations Data till 26th October 2025','sourceUrl':PDF,'publisherSourceUrl':INDEX,'dataAsOf':DATA_DATE,'snapshotLabel':'BEE public charging installation records for Andhra Pradesh as of 26 Oct 2025; source PDF created Feb 2026. No live availability or access verification. Known suspect pins excluded.','retrievedAt':RETRIEVAL,'stations':list(records.values()),'audit':{'apSourceRows':len(rows),'acceptedRows':summary['accepted_rows'],'sourceLocationGroups':len(records),'quarantinedRecords':len(quarantine),'unreadableAddressRows':summary['unreadable_address_rows'],'previousSnapshotRecords':len(previous),'preservedPreviousStationIds':len(set(s['id'] for s in previous)&set(r['id'] for r in records.values())),'fameIIAggregate':{'installed':538,'operational':469,'asOf':'2026-07-01','sourceUrl':OPERATIONAL,'scope':'FAME-II three OMCs only; no station-level operational flags'},'plannedTender':{'sites':131,'sourceUrl':TENDER,'status':'proposed procurement locations; none imported from this tender'}}}
 return out,quarantine

def main():
 p=argparse.ArgumentParser();p.add_argument('pdf',type=Path);p.add_argument('output',type=Path);p.add_argument('quarantine',type=Path);p.add_argument('--rows-json',type=Path,help='Previously extracted raw BEE AP rows for reproducible local audit');p.add_argument('--previous',type=Path,help='Original BEE GZIP snapshot (defaults to existing output)');a=p.parse_args()
 rows=json.loads(a.rows_json.read_text()) if a.rows_json else get_rows(a.pdf)
 previous_path=a.previous or a.output
 previous=json.loads(gzip.decompress(previous_path.read_bytes()))['stations'] if previous_path.exists() else []
 out,quarantine=build(rows,previous)
 a.output.write_bytes(gzip.compress((json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n').encode(),mtime=0))
 a.quarantine.write_text(json.dumps({'sourceUrl':PDF,'notes':'Reported coordinates not corrected or shown as chargers; retain for further verification.','records':quarantine},ensure_ascii=False,indent=2)+'\n')
 print(json.dumps(out['audit'],indent=2))
if __name__=='__main__':main()
