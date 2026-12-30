import test from 'node:test';
import assert from 'node:assert/strict';
import {estimateSOH,validParkingPin,accessoryOptions,repairMatches,makeParkingRecord} from '../public/owner-care.mjs';
test('SOH capacity estimate validates comparable positive capacity values',()=>{
 assert.equal(estimateSOH(50,45),90);
 assert.equal(estimateSOH(50,51),null);
 assert.equal(estimateSOH(0,10),null);
 assert.equal(estimateSOH('50',45),null);
 assert.equal(estimateSOH(50,NaN),null);
});
test('parking GPS validates zero and rejects unknown or out-of-bounds values',()=>{
 assert.equal(validParkingPin(0,0),true);
 assert.equal(validParkingPin(17,81),true);
 assert.equal(validParkingPin(91,81),false);
 assert.equal(validParkingPin(null,81),false);
});
test('repair filters high-voltage requests to model brand service listings',()=>{
 const profile={type:'car',brand:'MG'},places=[{name:'MG service',kind:'service',brand:'MG',vehicleTypes:['car'],distanceKm:3},{name:'Tata service',kind:'service',brand:'Tata',vehicleTypes:['car'],distanceKm:2},{name:'Basic shop',kind:'repair',vehicleTypes:['car'],distanceKm:1}];
 assert.deepEqual(repairMatches(places,profile,'high').map(x=>x.name),['MG service']);
 assert.deepEqual(repairMatches(places,profile,'basic').map(x=>x.name),['Basic shop','MG service']);
});
test('accessory categories adapt to the selected vehicle without asserting fit',()=>{
 assert.ok(accessoryOptions('car').some(x=>x.id==='camera'));
 assert.ok(!accessoryOptions('bike').some(x=>x.id==='mats'));
});

test('parking GPS is optional and coordinates are retained only with explicit consent',()=>{
 const coords={lat:17.034,lon:81.8,accuracy:15,fixAt:9000};
 assert.equal(makeParkingRecord({vehicle:'MG',coords,gpsConsent:false}),null);
 const manual=makeParkingRecord({vehicle:'MG',label:'Mall B2',coords,gpsConsent:false,at:10000});
 assert.equal(manual.locationSource,'manual');assert.equal('lat' in manual,false);assert.equal(manual.at,10000);
 const pinned=makeParkingRecord({vehicle:'MG',coords,gpsConsent:true,at:10000});
 assert.equal(pinned.locationSource,'gps');assert.equal(pinned.label,'Parked vehicle');assert.equal(pinned.accuracy,15);assert.equal(pinned.fixAt,9000);
 assert.equal(makeParkingRecord({vehicle:'MG',coords:{lat:100,lon:81},gpsConsent:true}),null);
});
test('parking photo stores only re-encoded bounded JPEG and the time added',()=>{
 const invalid=makeParkingRecord({label:'A',photo:'data:text/html;base64,dGVzdA==',photoAt:9000});
 assert.equal(invalid.photo,'');assert.equal(invalid.photoAt,null);
 const valid=makeParkingRecord({label:'A',photo:'data:image/jpeg;base64,YQ==',photoAt:9000});
 assert.equal(valid.photoAt,9000);assert.equal(valid.photo,'data:image/jpeg;base64,YQ==');
});
