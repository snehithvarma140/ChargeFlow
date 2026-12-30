import test from 'node:test';
import assert from 'node:assert/strict';
import {estimateSOH,validParkingPin,accessoryOptions,repairMatches} from '../public/owner-care.mjs';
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
