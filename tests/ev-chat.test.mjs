import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answerEVChat} from '../public/ev-chat.mjs';
import {triageIssue,manufacturerSource} from '../public/assistance.mjs';
const profile={type:'car',brand:'MG',model:'MG ZS EV'};
const opts={profile,triageIssue,manufacturerSource};
function ask(text,previous){return answerEVChat(text,{...opts,previous});}
test('EV chat answers common EV questions and links the applicable module',()=>{
 const cases=[['What is battery SOH?','battery','care'],['How do I plan a trip?','range','trip'],['How does battery swapping work?','swap','bookings'],['How much does charging cost?','cost','charging-plan'],['Where can I rent an EV?','explore','explore'],['Can I use a dashcam?','parts','care'],['Where are station facilities?','facilities','facilities']];
 for(const [q,topic,action] of cases){const result=ask(q);assert.equal(result.topic,topic,q);assert.equal(result.action,action,q);assert.ok(result.body.length>40);}
});
test('EV chat recognizes follow-ups without fabricating a live price or charge time',()=>{
 const first=ask('Explain AC and DC charging');
 assert.equal(first.topic,'charging');
 const time=ask('How long does it take?',first);assert.equal(time.topic,'charging');assert.match(time.body,/kWh.*kW/);
 const cost=ask('How much does it cost?',first);assert.equal(cost.topic,'cost');
 const battery=ask('What is battery SOH?');assert.match(battery.link,/mgmotor/);const replacement=ask('How much does it cost?',battery);assert.equal(replacement.topic,'battery');assert.match(replacement.body,/written quote/);
});
test('EV chat never treats smoke, battery failure or unsafe driving as ordinary Q&A',()=>{
 const fire=ask('Smoke while charging');assert.equal(fire.severity,'emergency');assert.equal(fire.phone,'112');assert.equal(fire.action,undefined);
 const follow=ask('What should I do next?',fire);assert.equal(follow.severity,'emergency');assert.equal(follow.phone,'112');
 assert.equal(ask('Is it safe?',follow).severity,'emergency');
 assert.equal(ask('Red light warning battery').severity,'stop');
 assert.equal(ask('Ran out of charge').severity,'recovery');
});
test('EV chat guards unknown questions and offers detailed warning check',()=>{
 const r=ask('Would you confirm this secret hidden technical fact?');assert.match(r.body,/don’t have a verified answer/);assert.equal(r.detail,true);
 const warning=ask('Charging fault');assert.equal(warning.topic,'symptom');assert.equal(warning.severity,'caution');assert.equal(warning.detail,true);
 const followup=ask('What should I do next?',warning);assert.equal(followup.severity,'caution');
});
test('marketplace and bookings describe simulated operations rather than actual payment',()=>{
 assert.match(ask('Buy an EV').body,/not a verified seller or a live transaction service/);
 assert.match(ask('Use wallet').body,/simulated/);
});
