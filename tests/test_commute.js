// Offline cross-network regression cases. Also check latest-start results
// against a forward-only search starting one minute later.
'use strict'
const assert=require('node:assert/strict')
const graph=require('../transit/network.json')
const feed=require('../transit/suburban.json')
const {suburbanRuns,suburbanIndex}=require('../transit/connections')
const {commuteCalendar,outdoorChecks}=require('../transit/trip-tools')
const {next}=require('../transit/router')(graph)
const {plan,places,previous,validDay}=require('../transit/commute')(graph,feed,suburbanRuns,next)
const day='2026-12-18'
const base={from:'r:sonipat',to:'p:iiit',date:day,deadline:600,buffer:10,delay:15,pace:70,maxWalk:1400}
const sample=changes=>plan({...base,...changes})
assert.equal(places.size,429)
assert.equal(validDay('2027-02-29'),false)
for(const bad of [{from:base.to},{from:'invalid'},{date:'2026-12-06'},{date:'2027-12-05'},{date:'2027-02-30'},
 {deadline:1440},{delay:-1},{delay:181},{buffer:-1},{pace:0},{earliest:1440},{maxWalk:3000},{method:'express'},
 {earliest:1439},{maxWalk:500},{excludeRail:true}])assert.equal(sample(bad),null,JSON.stringify(bad))
for(const [delay,depart,arrive,first,limit] of [
 [0,420,574,'64002',15],[15,420,588,'64002',17],[17,420,590,'64002',17],
 [18,402,574,'64472',31],[30,402,587,'64472',33],[45,329,530,'64464',107]]){
 const t=sample({delay})
 assert.deepEqual([t.depart,t.arrive,t.rides[0].train,t.delayLimit],[depart,arrive,first,limit])
 assert(t.meets&&t.latest)
}
const t=sample()
assert.deepEqual(t.legs.map(l=>l.type),['enter','rail','outside','metro','transfer','metro','exit'])
assert.deepEqual(t.rides.map(l=>l.train||l.line),['64002','yellow','violet'])
assert.deepEqual(outdoorChecks(t).map(c=>[c.id,c.at]),[['r:sonipat',420],['r:adarsh_nagar',491],['m:harkesh_nagar_okhla',577],['p:iiit',588]])
assert.equal(sample({pace:50}).depart,402)
assert.equal(sample({excludeTrain:'64002'}).rides[0].train,'64472')
assert.equal(sample({date:'2026-12-20'}).depart,402)
const missing=sample({method:'first',earliest:431})
assert.deepEqual([missing.rides[0].train,missing.depart,missing.arrive,missing.meets],['64470',442,612,false])
const early=sample({deadline:120})
assert(!early.latest&&!early.meets&&early.arrive===500)
assert.equal(sample({from:'m:vaishali',to:'m:rajiv_chowk'}).delayLimit,null)
assert(sample({from:'r:meerut_city',to:'m:hauz_khas'}).rides.some(l=>l.line==='rrts'))
const services=suburbanIndex(feed)
const dated=new Map()
let cases=0
for(const [from,to] of [['r:sonipat','p:iiit'],['m:vaishali','r:sonipat'],['r:ghaziabad','p:iiit'],
 ['p:iiit','r:sonipat'],['m:vaishali','m:rajiv_chowk'],['r:sonipat','r:ghaziabad'],
 ['m:shaheed_sthal:rrts','p:iiit'],['r:meerut_city','m:hauz_khas']]){
 for(const date of [day,'2026-12-19','2026-12-20']){
  if(!dated.has(date))dated.set(date,services.services(date))
  for(const [deadline,delay] of [[600,0],[600,15],[1230,45]]){
   const q={...base,date,from,to,deadline,delay}
   const trip=plan(q)
   assert(trip,JSON.stringify(q))
   let position=from,time=trip.depart
   for(const l of trip.legs){
    assert.equal(l.from,position)
    assert.equal(l.ready,time)
    assert(time<=l.start&&l.start<=l.end&&l.end<1440)
    if(l.distance)assert(l.distance<=q.maxWalk)
    if(l.stops){
     assert.equal(l.stops[0],l.from)
     assert.equal(l.stops.at(-1),l.to)
    }
    if(l.train)assert(dated.get(date).some(r=>r.train===l.train&&r.start===l.start&&
     'r:'+r.from===l.from&&'r:'+r.to===l.to&&r.arrive+delay===l.end))
    position=l.to;time=l.end
   }
   assert.equal(position,to)
   assert.equal(time,trip.arrive)
   assert.equal(trip.meets,time<=deadline-q.buffer)
   if(trip.latest){
    assert(trip.meets)
    const check=plan({...q,method:'first',earliest:trip.depart+1})
    assert(!check||!check.meets,'Later start found '+JSON.stringify(q))
   }
   cases++
  }
 }
}
console.log('Passed',cases,'mixed journeys, transfer times, train exclusions, missed rides, deadline and delay boundaries')
// A headway crossing the end of a slot is unusable. The inverse must agree
// with the actual forward helper down to the last second.
for(const slots of [[[60,180,20],[180,270,30]],[[60,61,0],[140,141,0]],[[0,90,15],[65,120,8],[130,131,0]]]){
 for(let limit=0;limit<300;limit++){
  let last=-Infinity
  for(let ready=0;ready<=limit;ready++)if(next(slots,ready,true)<=limit)last=ready
  assert.equal(previous(slots,limit),last)
 }
}
const now=Date.parse('2026-12-17T00:00Z')
const ics=commuteCalendar(t,'Sonipat → IIIT Delhi','Board, walk; change\n'+'मेट्रो '.repeat(50),15,now)
assert(ics.includes('DTSTART:20261218T013000Z')&&ics.includes('DTEND:20261218T041800Z'))
assert(ics.includes('TRIGGER:-PT15M')&&ics.includes('Board\\, walk\\; change\\n'))
for(const line of ics.split('\r\n'))assert(Buffer.byteLength(line)<=75)
assert.equal(commuteCalendar(t,'Trip','Details',15,Date.parse(day+'T06:45:00+05:30')),null)
console.log('Passed 900 inverse timetable checks, outdoor sampling, IST calendar alarms and UTF-8 folding')

// Connectivity smoke test for the exposed place picker. A single hub keeps
// runtime small while covering both endpoints of all directed links to it.
let count=0
for(const key of places.keys()){
 const hub=key==='m:rajiv_chowk'?'p:iiit':'m:rajiv_chowk'
 for(const [from,to] of [[key,hub],[hub,key]]){
  const trip=sample({from,to,deadline:1439,buffer:0,delay:0})
  assert(trip&&trip.meets&&trip.rides.length,from+' → '+to)
  assert.equal(trip.legs[0].from,from)
  assert.equal(trip.legs.at(-1).to,to)
  assert(trip.legs.every(l=>l.ready<=l.start&&l.start<=l.end&&l.end<1440&&places.has(l.from)&&places.has(l.to)))
  count++
 }
}
console.log('Passed',count,'weekday journeys to and from reference stops for all',places.size,'places')
