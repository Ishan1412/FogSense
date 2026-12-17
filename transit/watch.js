function mountConnections(){
 const $=id=>document.getElementById(id)
 const feed=JSON.parse($('nr-data').textContent)
 const index=suburbanIndex(feed)
 const station=id=>feed.stops[id][0]
 const currentDay=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)
 const time=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')+(m>=1440?' +'+Math.floor(m/1440)+'d':'')
 const dateMinutes=()=>Math.floor((Date.now()+19800000-Date.parse($('boardDate').value+'T00:00Z'))/60000)
 const fmt=t=>'#'+t.train+'   '+time(t.start)+' → '+time(t.arrive)
 const levels={room:'You have time to change',tight:'It’s a tight connection',miss:'You’ll probably miss this train',cancelled:'Second train cancelled',past:'Departure time passed',stale:'Check the latest delay'}
 let rows=[],firstList=[],secondList=[],example=true,report=null,watch=false,lastLevel='',events=[],summary='',weatherId=0,dirty=false
 const first=()=>firstList[$('nrFirst').selectedIndex]
 const second=()=>secondList[$('nrSecond').selectedIndex]
 const day=$('boardDate')
 const keyOf=r=>r&&r.train+'-'+r.start
 function invalidateWeather(){
  weatherId++;$('stationWeather').disabled=false
  $('wxNote').textContent='The forecast won’t change your train times.'
 }
 day.min=feed.start;day.max=feed.end
 function populate(el,items,selected){
  el.replaceChildren(...items.map(([key,title])=>new Option(title,key)))
  if(items.some(([key])=>selected===key))el.value=selected
  if(!items.length)el.replaceChildren(new Option('No service',''))
  el.disabled=!items.length
 }
 function listStations(id,ids,value){
  const items=[...new Set(ids)].sort((a,b)=>station(a).localeCompare(station(b))).map(key=>[key,station(key)])
  populate($(id),items,value)
 }
 function serviceOptions(el,items,choice){
  populate($(el),items.map(r=>[r.train+'-'+r.start,fmt(r)]),choice)
 }
 const local=['127.0.0.1','localhost'].includes(location.hostname)
 let revision=0
 function configureBoard(){
  revision++
  const code=Object.hasOwn(boardCodes,$('nrChange').value)&&boardCodes[$('nrChange').value]
  $('onlineRail').hidden=example
  $('cloudAccess').hidden=local||location.protocol!=='https:'
  $('boardLabel').textContent=code?'RailRadar · '+code:'Timetable only'
  $('boardReply').textContent=''
  $('boardCheck').disabled=!code||location.protocol==='file:'
  $('mailOn').disabled=!code
  $('boardInfo').textContent=!code?'This station has no live board mapping. Enter an update below.':
   location.protocol==='file:'?'Open FogSense from its server to check train updates.':
   local?'Check both trains in the last hour before departure. Email watches run on AWS.':
   'One private watch per deployment. We check every five minutes in the last hour before departure and email changes to the confirmed inbox. Closing this tab won’t stop it.'
 }
 function tripData(){
  return {date:day.value,from:first().from,via:first().to,to:second().to,first:keyOf(first()),second:keyOf(second()),
   minimum:$('walkMin').valueAsNumber,maximum:$('walkMax').valueAsNumber}
 }
 async function boardAction(action){
  const version=++revision,trip=tripData(),reply=$('boardReply')
  if(!local&&!$('watchCode').value){reply.textContent='Enter the owner’s private watch code.';return}
  reply.textContent='Checking…'
  try{
   const path=location.pathname.replace(/\/?$/,'/')+'watch'
   const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-Watch-Code':$('watchCode').value},
    body:JSON.stringify({action,trip}),redirect:'error',signal:AbortSignal.timeout(25000)})
   const result=await r.json()
   if(version!==revision)return
   if(!result.detail)throw Error()
   reply.textContent=(action==='start'&&r.ok?'Email watch saved. ':'')+result.detail
   if(r.ok&&['start','check'].includes(action)&&['firstCancelled','departed','cancelled'].includes(result.level)){
    if(result.level==='cancelled'){
     $('cancel').checked=true
     if(Number.isInteger(result.delay))$('nrDelay').value=result.delay
     $('age').value=Math.max(0,Math.floor((Date.now()-result.stamp)/60000))
     apply(true,'RailRadar board')
    }else{
     report=null;watch=false;$('watch').textContent='Desktop alerts'
     $('nrAlert').className='signal miss'
     $('signalHeading').textContent=result.level==='departed'?'Your connection has left':'First train cancelled'
     $('signalTag').textContent='RailRadar board';$('signalDetail').textContent=result.detail
     $('signalAdvice').textContent='Confirm at the station or enter a newer update.'
     for(const id of ['gap','eta','ready','dep','backups','backupHint','saved'])$(id).textContent=''
     summary=result.detail
    }
    return
   }
   if(!r.ok||!['start','check'].includes(action)||!Number.isInteger(result.delay)||!result.stamp||
     ['unknown','departed','firstCancelled'].includes(result.level))return
   const age=Math.max(0,Math.floor((Date.now()-result.stamp)/60000))
   if(age>=20||!result.secondLive)return
   $('nrDelay').value=result.delay;$('age').value=age;$('cancel').checked=result.cancelled
   apply(true,'RailRadar board')
  }catch{
   if(version===revision)reply.textContent='Could not confirm the request. Check watch status or enter an update below.'
  }
 }
 for(const [id,action] of Object.entries({boardCheck:'check',mailOn:'start',mailOff:'stop',mailStatus:'status'}))
  $(id).onclick=()=>boardAction(action)
 function setup(stage=0,defaults=false){
  const from=$('nrFrom'),via=$('nrChange'),to=$('nrTo')
  if(stage<=0){
   rows=day.value>=feed.start&&day.value<=feed.end?index.services(day.value):[]
   listStations('nrFrom',rows.filter(r=>r.start<1440).map(r=>r.from),defaults?'sonipat':from.value)
  }
  if(stage<=1){
   const ids=rows.filter(r=>r.from===from.value&&r.start<1440).map(r=>r.to)
   listStations('nrChange',ids,defaults?'old_delhi':via.value)
  }
  if(stage<=2){
   firstList=index.options(rows,from.value,via.value,0,1440)
   const upcoming=firstList.find(r=>r.start>=dateMinutes())
   serviceOptions('nrFirst',firstList,example&&defaults?'64002-430':keyOf(upcoming)||$('nrFirst').value)
  }
  const one=first()
  const onward=one?rows.filter(r=>r.from===via.value&&r.to!==from.value&&r.start>one.arrive&&r.start<=one.arrive+1440&&r.train!==one.train):[]
  if(stage<=3)listStations('nrTo',onward.map(r=>r.to),defaults?'ghaziabad':to.value)
  if(stage<=4){
   secondList=one?index.options(onward,via.value,to.value,one.arrive+1,one.arrive+1441,one.train):[]
   const practical=secondList.find(r=>r.start>=one.arrive+Number($('walkMax').value)+5)
   serviceOptions('nrSecond',secondList,example&&defaults?'64406-560':keyOf(practical))
  }
  report=null;events=[];lastLevel='';dirty=false;watch=false
  $('watch').textContent='Desktop alerts'
  $('nrDelay').value=example?30:0;$('age').value=example?12:0
  $('cancel').checked=false
  $('saved').textContent=''
  $('boardDate').disabled=example
  $('sampleRail').setAttribute('aria-pressed',String(example))
  $('myRail').setAttribute('aria-pressed',String(!example))
  $('nrContext').textContent=example?'Real timetable, sample delay. Try changing the delay below.':'Choose your first train, then your connection. +1d means the next day.'
  $('scenarios').hidden=!example
  $('updateCaption').textContent=example?'Try a different delay or change how long the walk takes.':'Use the station check above or enter a delay manually.'
  invalidateWeather()
  $('watch').disabled=example
  const ok=Boolean(one&&second())
  $('nrActive').hidden=!ok;$('nrEmpty').hidden=ok
  $('nrEmpty').textContent=rows.length?'No connecting service within 24 hours. Try a different train or interchange.':'Choose a date in the loaded timetable range.'
  configureBoard()
  if(ok)apply(example)
 }
 function apply(confirmed=true,source='Your update'){
  const [delay,age,minimum,maximum]=['nrDelay','age','walkMin','walkMax'].map(id=>$(id).valueAsNumber)
  if(![delay,age,minimum,maximum].every(Number.isInteger)||minimum>maximum||
    ['nrDelay','age','walkMin','walkMax'].some(id=>!$(id).validity.valid)){
   $('saved').textContent='Enter whole minutes within the limits. The shortest walk must not exceed the longest. Previous result retained.'
   return
  }
  if(report&&report.delay!==delay)invalidateWeather()
  dirty=false
  for(const choice of $('scenarios').querySelectorAll('button')){
   choice.setAttribute('aria-pressed',String(!$('cancel').checked&&delay===+choice.dataset.delay&&age===+choice.dataset.age))
  }
  report={source,delay,age,minimum,maximum,cancelled:$('cancel').checked,stamp:Date.now(),confirmed}
  $('saved').textContent=example?'Switch to My journey to turn on alerts.':confirmed?'Update recorded in this tab. Enter a new report when the delay changes.':'These are scheduled times. Add a delay to update your plan.'
  renderWatch()
 }
 function renderWatch(){
  if(!report||!first()||!second())return
  const one=first(),two=second()
  const now=example?Math.max(one.start,one.arrive-20):dateMinutes()
  const age=report.age+(example?0:Math.max(0,Math.floor((Date.now()-report.stamp)/60000)))
  const risk=transferRisk({...report,age:report.confirmed?age:0,now,arrival:one.arrive,departure:two.start})
  const {level,eta,ready,allowance,slack}=risk
  const backups=backupServices(index.options(rows,two.from,two.to,two.start+1,two.start+1441,one.train),two,risk)
  const title=!report.confirmed&&level==='room'?'There’s time on the timetable':levels[level]
  $('signalTag').textContent=(example?'Example · '+time(now)+' IST':report.confirmed?report.source:'Timetable only')+(report.confirmed?' · Updated '+age+' min ago':' · No live updates')
  $('nrAlert').className='signal '+level
  $('signalHeading').textContent=title
  $('ticketStation').textContent=station(one.to)
  $('gap').textContent=report.cancelled?'Cancelled':slack<0?(-slack)+' min short':slack+' min spare'
  $('eta').textContent=time(eta);$('ready').textContent=time(ready);$('dep').textContent=time(two.start)
  $('signalDetail').textContent=level==='cancelled'?'You marked #'+two.train+' as cancelled. Check the next option.':
   level==='past'?'The scheduled departure has passed. Confirm whether #'+two.train+' has actually left.':
   'Train #'+one.train+' is due at '+time(eta)+'. The walk takes '+report.minimum+'–'+report.maximum+' min.'+(allowance?' We’ve added '+allowance+' min for the age of the update.':'')
  $('signalAdvice').textContent=(risk.stale?'Check running status again. ':'')+(level==='room'?'Check platform and train status before changing.':
   backups.length?'You could take #'+backups[0].train+' to '+station(two.to)+' at '+time(backups[0].start)+'.':'No suitable later service found in this timetable.')
  $('backupHint').textContent=station(two.from)+' → '+station(two.to)+'. These departures from '+time(ready+5)+' onwards allow 5 min to board.'
  const list=$('backups')
  list.replaceChildren()
  for(const r of backups){
   const item=document.createElement('div')
   item.className='row backup'
   const name=document.createElement('b'),timing=document.createElement('span')
   name.textContent='#'+r.train
   timing.textContent=time(r.start)+' → '+time(r.arrive)
   item.append(name,timing);list.append(item)
  }
  if(!backups.length)list.textContent='We couldn’t find another train that fits in the next 24 hours. Ask at the station for other options.'
  summary=[(example?'SIMULATION · ':'')+'Fog Mode · '+day.value+' IST',station(one.from)+' → '+station(one.to)+' → '+station(two.to),
    fmt(one)+' / '+fmt(two),title,$('signalDetail').textContent,$('signalAdvice').textContent,'Check with NTES. Timetable estimates only.'].join('\n')
  $('copyRail').textContent='Copy plan'
  const state=level+(!['past','cancelled','miss'].includes(level)&&risk.stale?'-old':'')
  if(lastLevel!==state){
   events.unshift((example?time(now):new Date(Date.now()+19800000).toISOString().slice(11,16))+' · '+title+(risk.stale&&report.confirmed?' · old update':''))
   events=events.slice(0,3)
   if(watch&&!example&&level!=='room'&&window.Notification?.permission==='granted'){
    try{new Notification('FogSense · '+title,{body:$('signalAdvice').textContent,tag:'fogsense-connection'})}catch{$('saved').textContent='Desktop alerts unavailable. Keep the page visible.'}
   }
   lastLevel=state
  }
  $('history').replaceChildren('Recent updates',...events.map(text=>{const el=document.createElement('small');el.textContent=text;return el}))
 }
 for(const [i,id] of ['boardDate','nrFrom','nrChange','nrFirst','nrTo','nrSecond'].entries()){
  $(id).onchange=()=>{example=false;setup(i)}
 }
 $('sampleRail').onclick=()=>{example=true;day.value='2026-12-18';$('walkMin').value=5;$('walkMax').value=15;setup(0,true)}
 $('myRail').onclick=()=>{example=false;day.value=currentDay();setup(0,true)}
 $('report').onclick=()=>apply()
 for(const id of ['nrDelay','age','walkMin','walkMax','cancel'])$(id).oninput=()=>{
  revision++;dirty=true;$('saved').textContent='Press Apply update to recalculate. The previous result is still shown.'
 }
 $('scenarios').onclick=e=>{
  if(e.target.dataset.delay===undefined)return
  $('nrDelay').value=e.target.dataset.delay;$('age').value=e.target.dataset.age;$('cancel').checked=false;apply()
 }
 $('watch').onclick=async()=>{
  if(example||!report?.confirmed||dirty){$('saved').textContent='Choose My journey and apply a delay report before enabling alerts.';return}
  if(watch){watch=false;$('watch').textContent='Desktop alerts';$('saved').textContent='Desktop alerts off.';return}
  const old=report
  try{
   if(!window.Notification||await Notification.requestPermission()!=='granted')throw Error()
   if(old!==report)return
   watch=true;$('watch').textContent='Disable alerts';$('saved').textContent='Alerts on for changes while this tab runs. Report delays manually.'
  }catch{$('saved').textContent='Notification permission unavailable. In-page warnings remain active.'}
 }
 $('copyRail').onclick=async()=>{
  try{await navigator.clipboard.writeText(summary);$('copyRail').textContent='Copied ✓'}catch{window.prompt('Copy plan',summary)}
 }
 $('stationWeather').onclick=async()=>{
  const id=++weatherId,one=first(),[place,latitude,longitude]=feed.stops[one.to]
  const when=one.arrive+(report?.delay||0)
  const stamp=new Date(Date.parse(day.value+'T00:00Z')+Math.floor(when/60)*3600000).toISOString().slice(0,16)
  $('stationWeather').disabled=true;$('wxNote').textContent='Checking '+place+'…'
  try{
   const query=new URLSearchParams({latitude,longitude,hourly:'visibility',timezone:'Asia/Kolkata',forecast_days:'7'})
   const r=await fetch('https://api.open-meteo.com/v1/forecast?'+query,{signal:AbortSignal.timeout(12000),referrerPolicy:'no-referrer'})
   if(!r.ok)throw Error()
   const p=await r.json(),v=p.hourly.visibility[p.hourly.time.indexOf(stamp)]
   if(id!==weatherId)return
   $('wxNote').textContent=Number.isFinite(v)&&p.hourly_units.visibility==='m'?place+' · '+stamp.replace('T',' ')+' IST · forecast visibility '+v.toLocaleString('en-IN')+' m. Context only.':'No forecast for this arrival hour. The train estimates are unchanged.'
  }catch{if(id===weatherId)$('wxNote').textContent='Weather unavailable. Connection calculations still work.'}
  finally{if(id===weatherId)$('stationWeather').disabled=false}
 }
 $('sampleRail').click()
 setInterval(()=>{if(!example)renderWatch()},30000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!example)renderWatch()})
}
