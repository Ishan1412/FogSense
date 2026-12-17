'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const graph=require('./transit/network.json')
const feed=require('./transit/suburban.json')
const {route,plan,next}=require('./transit/router')(graph)
const {suburbanIndex,transferRisk,backupServices}=require('./transit/connections')
const roadSample=require('./transit/road')
const day='2026-12-18'
const raw=fs.readFileSync(__dirname+'/index.html','utf8')
for(const name of fs.readdirSync(__dirname+'/transit').filter(n=>/\.(js|html|css|json)$/.test(n))){
 assert(raw.includes(fs.readFileSync(__dirname+'/transit/'+name,'utf8').trim()),'Run python3 transit/embed.py after editing '+name)
}
assert.equal(Object.keys(graph.stations).length,288)
assert.equal(feed.trips.length,400)
for(const id of Object.keys(graph.stations)){
 if(id==='vaishali')continue
 for(const [start,finish] of [['vaishali',id],[id,'vaishali']]){
  const path=route(start,finish,450,day)
  assert(path, start+' → '+finish)
  let last=450*60,place=start
  for(const leg of path.legs){
   assert.equal(graph.places[leg.from],place)
   assert(leg.start>=last&&leg.end>=leg.start)
   last=leg.end;place=graph.places[leg.to]
  }
  assert.equal(place,finish)
 }
}
const input={from:'vaishali',to:'govind_puri',first:420,deadline:540,buffer:10,access:5,egress:12,date:day}
const {latest,earliest}=plan(input)
assert.equal(latest.start,448)
assert.equal(latest.arrival,530)
assert.deepEqual(earliest.legs.filter(l=>l.line).map(l=>l.line),['blue_branch','pink','violet'])
assert.equal(plan({...input,first:449}).latest,null)
assert(plan({...input,full:true}).latest.start<latest.start)
assert(!route('vaishali','govind_puri',100,'2028-01-01'))
assert.equal(next([[10,20,4],[30]],15,false),17)
assert.equal(next([[10,20,4],[30]],19,false),30)
assert.equal(next([[30]],31,false),Infinity)
const {services,options}=suburbanIndex(feed)
const rows=services(day)
const optionsFor=(a,b)=>options(rows,a,b,0,1440)
const a=optionsFor('sonipat','old_delhi').find(r=>r.train==='64002')
const second=optionsFor('old_delhi','ghaziabad')
const b=second.find(r=>r.train==='64406')
const report={arrival:a.arrive,departure:b.start,delay:30,age:12,minimum:5,maximum:15,now:495,cancelled:false}
const risk=transferRisk(report)
assert.deepEqual([risk.level,risk.slack,risk.ready],['tight',-5,565])
assert.equal(backupServices(second,b,risk)[0].train,'64903')
const miss=transferRisk({...report,delay:45,age:2})
assert.equal(miss.level,'miss')
assert.equal(backupServices(second,b,miss)[0].train,'64404')
assert.equal(transferRisk({...report,delay:0,age:0}).level,'room')
assert.equal(transferRisk({...report,delay:0,age:20}).level,'stale')
assert.equal(transferRisk({...report,now:560}).level,'past')
assert.equal(transferRisk({...report,cancelled:true}).level,'cancelled')
assert.equal(backupServices([],b,risk).length,0)
assert(optionsFor('ghaziabad','old_delhi').some(r=>r.start===130))
assert(optionsFor('ghaziabad','old_delhi').some(r=>r.arrive>1440))
assert.equal(services('2028-01-02').length,0)
assert.notEqual(services('2026-12-20').length,rows.length)
const drive=roadSample({code:'Ok',routes:[{geometry:{coordinates:[[77,28],[78,29],[79,30]]},duration:1200,distance:12345,legs:[{annotation:{duration:[300,900]}}]}]},['A',28,77],['B',30,79])
assert.deepEqual(drive.stops[1].slice(1),[29,78,.25])
assert.equal(drive.minutes,20)
assert.throws(()=>roadSample({code:'NoRoute'}))
console.log('Passed 574 Metro paths, schedules, calendars, midnight service, transfer risks, backups and road sampling')
