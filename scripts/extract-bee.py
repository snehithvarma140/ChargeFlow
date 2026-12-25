"""Extract factual charging location coordinates and fields from the publicly published BEE PDF via pdftotext -layout.
Only accept numeric India coordinates, recognized ownership and state, and known charger types. Group co-located entries.
Usage: pdftotext -layout BEE.pdf bee.txt; python scripts/extract-bee.py bee.txt data/bee-stations.json
"""
import sys,re,json,hashlib,math
from pathlib import Path
PDF='https://beeindia.gov.in/WriteReadData/RTF1984/EV_PCS_Data_29277.pdf'
states=['Andhra Pradesh','Telangana','Karnataka','Tamil Nadu']
centers=[(17.0005,81.804),(16.9891,82.2475),(16.5062,80.648),(17.6868,83.2185),(16.5449,81.5212),(16.3067,80.4365),(17.385,78.4867),(12.9716,77.5946),(13.0827,80.2707)]
def within(lat,lon):
 return any((lat-a)**2+((lon-b)*math.cos(math.radians(a)))**2<0.70**2 for a,b in centers)
coord=re.compile(r'(?<![\d.])([+-]?\d{1,2}\.\d{3,9})\s+([+-]?\d{2,3}\.\d{3,9})(?![\d.])')
owner=re.compile(r'^\s*(.*?)\s{2,}(Govt\.?|Private)\s*(.*?)\s*$',re.I)
kind=[('Combo (CCS-II+CHAdeMO)', ['CCS2','CHAdeMO']),('CCS-II',['CCS2']),('Type-II AC',['Type 2']),('Type-II',['Type 2']),('Bharat AC-001',['Bharat AC001']),('Bharat DC-001',['Bharat DC001']),('LEV DC Charge Point',['LEV DC']),('LEV AC Charge point',['LEV AC']),('CHAdeMO',['CHAdeMO']),('CCS-I',['CCS1'])]
records={}
for page_i,page in enumerate(Path(sys.argv[1]).read_text(errors='replace').split('\f'),1):
 lines=page.splitlines()
 for i,line in enumerate(lines):
  m=coord.search(line)
  if not m:continue
  lat,lon=map(float,m.groups())
  if not (6<=lat<=37 and 68<=lon<=98 and within(lat,lon)):continue
  pre=line[:m.start()].strip(); match=owner.match(pre)
  if not match:continue
  operator=match.group(1).strip()
  if not operator or len(operator)>45:continue
  rest=match.group(3).strip()
  if not any(st in rest for st in states):
   if i==0:continue
   prev=lines[i-1].strip()
   if coord.search(prev) or not any(prev.startswith(st) for st in states):continue
   rest=prev
  state=next((st for st in states if rest.startswith(st)),None)
  if state is None:continue
  cols=re.split(r'\s{2,}',rest)
  if len(cols)<4:continue
  district,city,address=cols[1],cols[2],cols[3]
  if len(address)<4:continue
  source_tail=line[m.end():].strip()
  context=source_tail+' '+rest
  types=next((names for raw,names in kind if raw.casefold() in context.casefold()),[])
  numbers=re.search(r'(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\d+)\s*$',source_tail)
  power=float(numbers.group(2)) if numbers and 0<float(numbers.group(2))<=350 else None
  count=int(numbers.group(3)) if numbers and 0<int(numbers.group(3))<100 else None
  key=(round(lat,5),round(lon,5),operator.casefold())
  if key not in records:
   records[key]={'id':'bee-'+hashlib.sha1(str(key).encode()).hexdigest()[:12],'name':operator+' · '+address[:56],'lat':lat,'lon':lon,'address':address+', '+city+', '+district+', '+state,'operator':operator,'connectors':[],'status':'unknown','source':'Bureau of Energy Efficiency station list','sourcePage':page_i,'sourceUrl':PDF+'#page='+str(page_i),'updatedAt':None,'openingHours':None,'access':None,'fee':None}
  r=records[key]
  for t in types:
   if not any(c['type']==t and c['power']==(f'{power:g} kW' if power else None) for c in r['connectors']):
    r['connectors'].append({'type':t,'power':f'{power:g} kW' if power else None,'count':count})
out={'source':'Bureau of Energy Efficiency (India), EV_PCS_Data_29277.pdf','sourceUrl':PDF,'snapshotLabel':'Published list; PDF metadata February 2026, retrieved December 25, 2026. Not live availability.','retrievedAt':'2026-12-25T09:30:00Z','stations':[r for r in records.values() if 'Andhra Pradesh' in r['address']]}
Path(sys.argv[2]).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print('Records:',len(records),'Andhra Pradesh',sum('Andhra Pradesh' in r['address'] for r in records.values()))
for r in records.values():
 if 'River Bay' in r['address']:print(r)
