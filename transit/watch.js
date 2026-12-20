function mountConnections(){
 const $=id=>document.getElementById(id)
 const feed=JSON.parse($('nr-data').textContent)
 const index=suburbanIndex(feed)
 const station=id=>feed.stops[id][0]
 const currentDay=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)
 function time(m){
  const within=((m%1440)+1440)%1440,offset=Math.floor(m/1440)
  return String(Math.floor(within/60)).padStart(2,'0')+':'+String(within%60).padStart(2,'0')+
   (offset?' '+(offset>0?'+':'')+offset+'d':'')
 }
 const dateMinutes=()=>Math.floor((Date.now()+19800000-Date.parse($('boardDate').value+'T00:00Z'))/60000)
 const fmt=t=>'#'+t.train+'   '+time(t.start)+' → '+time(t.arrive)
 const levels={room:'You have time to change',tight:'It’s a tight connection',miss:'You’ll probably miss this train',cancelled:'Second train cancelled',past:'Departure time passed',stale:'Check the latest delay'}
 let rows=[],firstList=[],secondList=[],example=true,report=null,watch=false,lastLevel='',events=[],summary='',weatherId=0,dirty=false
 const replay=JSON.parse($('replay-data').textContent)
 let frame=null,playing=null,passData=null,excluded=[],previousPlan=null,trial=null
 const tripKey='fogsense.saved.v1'
 const first=()=>firstList[$('nrFirst').selectedIndex]
 const second=()=>secondList[$('nrSecond').selectedIndex]
 const day=$('boardDate')
 const keyOf=r=>r&&r.train+'-'+r.start
 function invalidateWeather(){
  weatherId++;$('stationWeather').disabled=false
  $('wxNote').textContent='Check visibility around your platform change. Weather won’t change the train times.'
  $('weatherHours').replaceChildren();$('weatherHours').hidden=true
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
  $('stationWeather').hidden=example
  $('stationWeather').parentElement.hidden=example
  revision++
  const code=Object.hasOwn(boardCodes,$('nrChange').value)&&boardCodes[$('nrChange').value]
  $('onlineRail').hidden=example||!!feed.sample
  $('cloudAccess').hidden=local||location.protocol!=='https:'
  $('boardLabel').textContent=code?'RailRadar · '+code:'Timetable only'
  $('boardReply').textContent=''
  $('boardCheck').hidden=!code||location.protocol==='file:'||location.port==='3000'
  $('boardCheck').disabled=!code||location.protocol==='file:'
  $('mailOn').disabled=!code
  $('boardInfo').textContent=!code?'This station has no live board mapping. Use a manual update.':
   location.protocol==='file:'||location.port==='3000'?'Live checks need a configured server. You can enter a delay manually from NTES.':
   local?'Check both trains in the last hour before departure. Email watches run on AWS.':
   'One private watch per deployment. We check every five minutes in the last hour before departure and email changes to the confirmed inbox. Closing this tab won’t stop it.'
 }
 function tripData(){
  return {date:day.value,from:first().from,via:first().to,to:second().to,first:keyOf(first()),second:keyOf(second()),
   minimum:$('walkMin').valueAsNumber,maximum:$('walkMax').valueAsNumber}
 }
 async function boardAction(action){
  const version=++revision,trip=tripData(),reply=$('boardReply')
  if(['start','check'].includes(action)&&!validWalk()){reply.textContent='Check your walking times first.';return}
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
   if(r.ok&&['start','check'].includes(action)&&result.level&&result.level!=='waiting'){
    excluded=Array.isArray(result.excluded)?result.excluded:[]
    if(['firstCancelled','departed','unknown'].includes(result.level)||!Number.isInteger(result.delay)||!result.secondLive){
     const status={firstCancelled:'First train cancelled',departed:'Your connection has left',cancelled:'Second train cancelled'}
     report=null;watch=false;passData=null;$('metroOption').hidden=true;$('watch').textContent='Desktop alerts'
     $('railReminder').hidden=true
     $('stress').hidden=$('changeNotice').hidden=true
     previousPlan=null
     $('nrAlert').className='signal '+(status[result.level]?'miss':'unknown')
     $('signalHeading').textContent=status[result.level]||'Check the station display'
     $('signalTag').textContent='RailRadar board';$('signalDetail').textContent=result.detail
     $('signalAdvice').textContent='Confirm both trains or enter a fresh manual update.'
     invalidateWeather();$('transferTimes').hidden=true;$('pass').disabled=true
     for(const id of ['backups','limitNote','saved'])$(id).textContent=''
     $('backupHint').textContent='New times are needed before we can suggest a connection.'
     summary=result.detail
     return
    }
   }
   if(!r.ok||!['start','check'].includes(action)||!Number.isInteger(result.delay)||!result.stamp||
     ['unknown','departed','firstCancelled'].includes(result.level))return
   const age=Math.max(0,Math.floor((Date.now()-result.stamp)/60000))
   if(age>=20||!result.secondLive)return
   $('nrDelay').value=result.delay;$('age').value=age;$('cancel').checked=result.cancelled
   apply(true,'RailRadar board',result.stamp)
  }catch{
   if(version===revision)reply.textContent='Could not confirm the request. Check watch status or enter an update below.'
  }
 }
 for(const [id,action] of Object.entries({boardCheck:'check',mailOn:'start',mailOff:'stop',mailStatus:'status'}))
  $(id).onclick=()=>boardAction(action)
 function stopReplay(){
  clearInterval(playing);playing=null
  $('playTrip').textContent='▶ Replay delays'
  $('playTrip').setAttribute('aria-pressed','false')
 }
 function showFrame(i){
  if(!frame||replay.steps[i].time<=frame.time){events=[];lastLevel=''}
  frame=replay.steps[i]
  $('nrDelay').value=frame.delay;$('age').value=frame.age
  $('walkMin').value=replay.trip.minimum;$('walkMax').value=replay.trip.maximum
  $('cancel').checked=false
  apply(true,'Replay')
 }
 for(const [i,step] of replay.steps.entries()){
  const button=document.createElement('button'),label=document.createElement('time')
  label.textContent=step.time
  button.append(label,step.delay?step.delay+' min late':'On time')
  button.onclick=()=>{stopReplay();showFrame(i)}
  $('steps').append(button)
 }
 $('playTrip').onclick=()=>{
  if(playing){stopReplay();return}
  let i=0
  showFrame(i)
  $('playTrip').textContent='Ⅱ Pause replay';$('playTrip').setAttribute('aria-pressed','true')
  playing=setInterval(()=>{
   if($('fog').hidden||document.hidden){stopReplay();return}
   showFrame(++i)
   if(i===replay.steps.length-1)stopReplay()
  },4600)
 }
 $('planTab').addEventListener('click',stopReplay)
 $('tripTab').addEventListener('click',stopReplay)
 $('photoTab').addEventListener('click',stopReplay)
 function renderLine(one,two){
  const line=$('journeyLine')
  line.replaceChildren()
  function node(name,caption,link=false){
   const el=document.createElement('div'),b=document.createElement(link?'span':'b')
   b.textContent=name;el.append(b)
   if(link)el.className='railLink'
   else{
    const note=document.createElement('small')
    note.textContent=caption;el.append(note)
   }
   line.append(el)
  }
  node(station(one.from),'Leave '+time(one.start))
  node('#'+one.train,'',true)
  node(station(one.to),'Change · '+(two.start-one.arrive)+' min')
  node('#'+two.train,'',true)
  node(station(two.to),'Arrive '+time(two.arrive))
 }
 function validWalk(){
  const [a,b]=[$('walkMin'),$('walkMax')]
  return a.validity.valid&&b.validity.valid&&a.valueAsNumber<=b.valueAsNumber
 }
 function refreshSaved(){
  let saved=false
  try{saved=!!localStorage.getItem(tripKey)}catch{}
  $('restoreTrip').hidden=$('forgetTrip').hidden=!saved
 }
 $('rememberTrip').onclick=()=>{
  if(!first()||!second()||!validWalk()){$('localNote').textContent='Choose both trains and check the walking range.';return}
  try{
   localStorage.setItem(tripKey,JSON.stringify(tripData()))
   $('localNote').textContent='Saved on this device. Load it here next time and check the date.'
   refreshSaved()
  }catch{$('localNote').textContent='Storage is blocked. Try saving your plan as an image.'}
 }
 $('forgetTrip').onclick=()=>{
  try{localStorage.removeItem(tripKey);refreshSaved();$('localNote').textContent='Saved trip removed from this device.'}
  catch{$('localNote').textContent='Storage is blocked.'}
 }
 $('restoreTrip').onclick=()=>{
  try{
   const t=JSON.parse(localStorage.getItem(tripKey))
   if(!t||typeof t.date!=='string'||t.date<feed.start||t.date>feed.end||
     !Number.isInteger(t.minimum)||!Number.isInteger(t.maximum)||t.minimum<1||t.minimum>90||t.maximum<t.minimum||t.maximum>120)throw Error()
   example=false;day.value=t.date
   $('walkMin').value=t.minimum;$('walkMax').value=t.maximum
   setup(0,false,t)
   if(!first()||!second()||!['from','via','to','first','second'].every(k=>tripData()[k]===t[k]))throw Error()
   $('localNote').textContent='Saved trip loaded for '+day.value+'. Check the date and enter a fresh delay.'
  }catch{$('myRail').click();$('localNote').textContent='Saved trip unavailable. Check your selection and save it again.'}
 }
 const finder=mountFinder({$,feed,index,station,time,currentDay,stopReplay,selectTrip:t=>{
  example=false;day.value=t.date
  $('walkMin').value=t.minimum;$('walkMax').value=t.maximum
  setup(0,false,t)
  $('nrContext').textContent='From your search · Scheduled times · Add a delay below.'
  $('journeyLine').scrollIntoView({block:'start'})
 }})
 function setup(stage=0,defaults=false,restore=null){
  finder.close()
  previousPlan=null;trial=null;$('changeNotice').hidden=true
  stopReplay();frame=null;passData=null;excluded=[];$('metroDetails').open=false
  $('passStatus').textContent='Keep a copy for patchy reception.'
  $('localNote').textContent='Only the trip and walk times are saved on this device.'
  if(!validWalk()){$('walkMin').value=5;$('walkMax').value=15}
  const from=$('nrFrom'),via=$('nrChange'),to=$('nrTo')
  if(stage<=0){
   rows=day.value>=feed.start&&day.value<=feed.end?index.services(day.value):[]
   listStations('nrFrom',rows.filter(r=>r.start<1440).map(r=>r.from),restore?.from||(defaults?replay.trip.from:from.value))
  }
  if(stage<=1){
   const ids=rows.filter(r=>r.from===from.value&&r.start<1440).map(r=>r.to)
   listStations('nrChange',ids,restore?.via||(defaults?replay.trip.via:via.value))
  }
  if(stage<=2){
   firstList=index.options(rows,from.value,via.value,0,1440)
   const upcoming=firstList.find(r=>r.start>=dateMinutes())
   serviceOptions('nrFirst',firstList,restore?.first||(example?replay.trip.first:keyOf(upcoming)||$('nrFirst').value))
  }
  const one=first()
  const onward=one?rows.filter(r=>r.from===via.value&&r.to!==from.value&&r.start>one.arrive&&r.start<=one.arrive+1440&&r.train!==one.train):[]
  if(stage<=3)listStations('nrTo',onward.map(r=>r.to),restore?.to||(defaults?replay.trip.to:to.value))
  if(stage<=4){
   secondList=one?index.options(onward,via.value,to.value,one.arrive+1,one.arrive+1441,one.train):[]
   const practical=secondList.find(r=>r.start>=one.arrive+Number($('walkMax').value)+5)
   serviceOptions('nrSecond',secondList,restore?.second||(example?replay.trip.second:keyOf(practical)))
  }
  report=null;events=[];lastLevel='';dirty=false;watch=false
  $('watch').textContent='Desktop alerts'
  $('nrDelay').value=example?30:0;$('age').value=example?12:0
  $('cancel').checked=false
  $('saved').textContent=''
  $('boardDate').disabled=example
  $('tripInputs').hidden=example
  $('previewAlert').hidden=!example
  $('watch').hidden=example
  refreshSaved()
  $('sampleRail').setAttribute('aria-pressed',String(example))
  $('myRail').setAttribute('aria-pressed',String(!example))
  $('nrContext').textContent=example?'18 Dec 2026 · IST · Simulated delays':'Choose your first train, then your connection. +1d means the next day.'
  $('scenarios').hidden=!example
  $('updateCaption').textContent=example?'Try a different delay or walking time. Replay restores the example.':'Enter the delay at the interchange. Use negative minutes for an early train.'
  invalidateWeather()
  $('watch').disabled=example
  const ok=Boolean(one&&second())
  $('nrActive').hidden=!ok;$('nrEmpty').hidden=ok
  $('nrEmpty').textContent=rows.length?'No connecting service within 24 hours. Try a different train or interchange.':'Choose a date in the loaded timetable range.'
  configureBoard()
  $('trainPath').hidden=!ok
  $('trainPath').open=false
  $('selectedRoute').replaceChildren()
  $('trainPath').ontoggle=()=>{
   if($('trainPath').open&&first()&&second())drawRailRoute($('selectedRoute'),[first(),second()],{feed,index,time})
  }
  $('journeyLine').hidden=!ok;$('rememberTrip').disabled=!ok
  if(ok){
   renderLine(one,second())
   if(example)showFrame(1)
   else apply(false)
  }
 }
 function apply(confirmed=true,source='Your update',reportedAt=null){
  const [delay,age,minimum,maximum]=['nrDelay','age','walkMin','walkMax'].map(id=>$(id).valueAsNumber)
  if(![delay,age,minimum,maximum].every(Number.isInteger)||minimum>maximum||
    ['nrDelay','age','walkMin','walkMax'].some(id=>!$(id).validity.valid)){
   $('saved').textContent='Enter whole minutes within the limits. The shortest walk must not exceed the longest. Previous result retained.'
   return
  }
  if(source!=='Replay'){stopReplay();frame=null}
  previousPlan=null;trial=null;$('changeNotice').hidden=true
  if(source!=='RailRadar board')excluded=[]
  if(report&&report.delay!==delay)invalidateWeather()
  dirty=false
  for(const [i,b] of [...$('steps').children].entries())b.setAttribute('aria-pressed',String(frame===replay.steps[i]))
  $('previewAlert').hidden=!frame
  $('jumpAlert').hidden=!frame
  if(frame){
   $('previewTitle').textContent=frame.time+' IST · '+(frame.message?'Email preview':'No alert needed')
   $('previewBody').textContent=frame.message||'There’s enough time to change. The monitor stays quiet until the connection risk changes.'
  }
  report={source,delay,age,minimum,maximum,cancelled:$('cancel').checked,reportedAt:reportedAt??Date.now()-age*60000,confirmed}
  $('saved').textContent=example?'Switch to My journey to turn on alerts.':confirmed?'Update recorded in this tab. Enter a new report when the delay changes.':'These are scheduled times. Add a delay to update your plan.'
  $('checkNote').textContent='Import the file to request a reminder 30 min before departure. Check your calendar alerts.'
  renderWatch()
  return true
 }
 function metroFallback(one,two,now,risk,backup){
  // Start at the interchange, not at the platform of the original second train.
  const leave=Math.max(now,risk.eta+risk.allowance)
  const alt=router.fallback(feed.stops[one.to],feed.stops[two.to],leave,day.value,+$('walkPace').value)
  $('metroOption').hidden=!alt
  if(!alt)return
  const {a,b,access,egress,legs,arrival,dayOffset}=alt
  const difference=backup?arrival-backup.arrive:0
  $('metroCompare').textContent='Via '+a.name+' → '+b.name+'. Estimated arrival at '+station(two.to)+' by '+time(arrival)+
   (backup?(difference?', '+Math.abs(difference)+' min '+(difference>0?'later':'earlier')+' than #'+backup.train: ', about the same time as #'+backup.train):'')+'. Includes both walks.'
  const list=$('metroSteps')
  list.replaceChildren()
  function segment(at,title,desc,color){
   const row=document.createElement('li'),label=document.createElement('time'),info=document.createElement('small')
   label.textContent=time(at);info.textContent=desc
   row.append(label,title,info)
   if(color)row.style.setProperty('--routeColor','#'+color)
   list.append(row)
  }
  segment(leave,'Walk to '+a.name,access+' min to the platform')
  for(const leg of legs){
   const start=dayOffset+Math.ceil(leg.start/60)
   const src=nameAt(leg.from),dest=nameAt(leg.to)
   if(leg.line){
    const [name,color]=graph.routes[leg.line]
    segment(start,name+' towards '+stationName(leg.direction),src+' → '+dest,color)
   }else segment(start,src===dest?'Change at '+src:'Walk to '+dest,Math.ceil((leg.end-leg.start)/60)+' min interchange')
  }
  segment(arrival-egress,'Walk from '+b.name,egress+' min to '+station(two.to)+' · arrive '+time(arrival))
 }
 $('walkPace').onchange=()=>renderWatch()
 function testDelay(one,two,later,now,allowance){
  const control=$('stressDelay')
  $('stress').hidden=false
  const max=Math.max(90,Math.ceil((report.delay+45)/15)*15)
  control.max=max
  $('stressMax').textContent=max+' min'
  function preview(delay){
   control.value=delay
   const {ready,next,limit}=delayChoice(one,two,later,{now,delay,maximum:report.maximum,allowance,cancelled:report.cancelled})
   $('stressValue').textContent=delay+' min'
   control.setAttribute('aria-valuetext',delay+' minutes')
   control.style.setProperty('--progress',100*delay/max+'%')
   $('stressResult').className=next===two?'fits':''
   $('stressTrain').textContent=!next?'No later train fits':(next===two?'Keep ':'Switch to ')+'#'+next.train+' at '+time(next.start)
   $('stressInfo').textContent='At platform '+time(ready)+(next?' · Arrive '+time(next.arrive)+'. '+(limit===delay?'One more minute would rule this out.':'Allows up to '+limit+' min of delay.') :'. Check other routes at the station.')
  }
  control.oninput=()=>{stopReplay();trial=+control.value;preview(trial)}
  $('stressReset').onclick=()=>{trial=null;preview(Math.max(0,report.delay))}
  preview(trial??Math.max(0,report.delay))
 }
 function switchTrain(next,undo=false){
  if(dirty){$('passStatus').textContent='Apply your changes first.';return}
  if(!report||example||!secondList.some(r=>keyOf(r)===keyOf(next)))return
  if(!undo&&(next.start<dateMinutes()+5||excluded.includes(keyOf(next)))){
   renderWatch();$('passStatus').textContent='The departure is no longer available. Check the latest options.';return
  }
  const old=second()
  if(!undo)previousPlan={train:old,cancelled:report.cancelled}
  $('nrSecond').value=keyOf(next)
  $('cancel').checked=undo?previousPlan.cancelled:false
  // The first-leg observation keeps its original timestamp and age. A live
  // second-leg report cannot be carried over to a new connecting service.
  report={...report,cancelled:$('cancel').checked}
  if(report.source==='RailRadar board')report.source='First train from RailRadar · Connection unverified'
  if(undo)previousPlan=null
  trial=null;events=[];lastLevel='';watch=false
  $('watch').textContent='Desktop alerts'
  $('trainPath').open=false;$('selectedRoute').replaceChildren()
  $('metroDetails').open=false
  renderLine(first(),second())
  configureBoard()
  renderWatch()
  $('changeNotice').hidden=undo
  $('changeNote').textContent='Switched to #'+next.train+' in this tab. Confirm service and ticket. Saved trips and email watches stay unchanged.'
  $('saved').textContent='The original delay report still applies. Recheck this connection before enabling alerts.'
  $('checkNote').textContent='Import a new calendar file if you change trains.'
  $('nrAlert').scrollIntoView({block:'start'})
 }
 $('undoChange').onclick=()=>{if(previousPlan)switchTrain(previousPlan.train,true)}

 function renderWatch(){
  if(!report||!first()||!second())return
  const one=first(),two=second()
  const now=example?(frame?Number(frame.time.slice(0,2))*60+Number(frame.time.slice(3)):one.arrive-20):dateMinutes()
  const age=example?report.age:Math.max(0,Math.floor((Date.now()-report.reportedAt)/60000))
  const risk=transferRisk({...report,age:report.confirmed?age:0,now,arrival:one.arrive,departure:two.start})
  const {level,eta,ready,allowance,slack}=risk
  const later=index.options(rows,two.from,two.to,two.start+1,two.start+1441,one.train).filter(r=>!excluded.includes(keyOf(r)))
  const backups=backupServices(later,two,risk)
  testDelay(one,two,later,now,allowance)
  const title=!report.confirmed&&level==='room'?'There’s time on the timetable':levels[level]
  $('signalTag').textContent=(example?'Example · '+time(now)+' IST':report.confirmed?report.source:'Timetable only')+(report.confirmed?' · Updated '+age+' min ago':' · No live updates')
  $('nrAlert').className='signal '+level
  $('signalHeading').textContent=title
  $('transferTimes').hidden=false
  $('ticketStation').textContent=station(one.to)+' · #'+two.train
  $('timingNote').textContent='Platform time allows '+report.maximum+' min to walk'+(allowance?' + '+allowance+' min for report age':'')+'.'
  const limit=two.start-one.arrive-report.maximum-allowance-5
  $('limitNote').textContent=limit<0?'Even an on-time arrival leaves less than five minutes after the walk and allowance.':
    'For this connection, a delay of up to '+limit+' minutes leaves a five-minute boarding margin with the current walk and report age.'
  $('gap').textContent=report.cancelled?'Cancelled':level==='past'?'Time passed':slack<0?(-slack)+' min short':slack+' min spare'
  $('eta').textContent=time(eta);$('ready').textContent=time(ready);$('dep').textContent=time(two.start)
  $('signalDetail').textContent=level==='cancelled'?'Train #'+two.train+' is reported cancelled. Check the next option.':
   level==='past'?'The scheduled departure has passed. Confirm whether #'+two.train+' has actually left.':
   'Train #'+one.train+' is due at '+time(eta)+'. The walk takes '+report.minimum+'–'+report.maximum+' min.'+(level==='miss'?' Even the shortest walk misses departure.':level==='tight'?' A longer walk could cost you the connection.':'')
  $('signalAdvice').textContent=(risk.stale?'Check running status again. ':'')+(level==='room'?'Check platform and train status before changing.':
   backups.length?'Backup · #'+backups[0].train+' to '+station(two.to)+' at '+time(backups[0].start)+'.':'No suitable later service found in this timetable.')
  const soonest=later.find(r=>r.start>=ready+5)
  const gain=soonest&&backups.length?soonest.arrive-backups[0].arrive:0
  $('backupHint').textContent=station(two.from)+' → '+station(two.to)+' · Ready by '+time(ready)+', plus 5 min to board. '+
    (gain>0?'The '+time(backups[0].start)+' arrives '+gain+' min before the '+time(soonest.start)+' train.':'Earliest arrival first.')
  const list=$('backups')
  list.replaceChildren()
  for(const r of backups){
   const item=document.createElement('div')
   item.className='backup'
   const name=document.createElement('b'),timing=document.createElement('span')
   name.textContent='#'+r.train
   timing.textContent=time(r.start)+' → '+time(r.arrive)
   const margin=document.createElement('span')
   margin.textContent=(r.start-ready)+' min spare'
   item.append(name,timing,margin)
   if(!example&&secondList.some(option=>keyOf(option)===keyOf(r))){
    const use=document.createElement('button')
    use.textContent='Use train';use.setAttribute('aria-label','Use train '+r.train+' at '+time(r.start))
    use.onclick=()=>switchTrain(r)
    item.classList.add('canSwitch')
    item.append(use)
   }
   list.append(item)
  }
  if(!backups.length)list.textContent='We couldn’t find another train that fits in the next 24 hours. Ask at the station for other options.'
  metroFallback(one,two,now,risk,backups[0])
  // A plan can be reopened hours later. Never export a relative age by itself.
  const tag=example||!report.confirmed?$('signalTag').textContent:
   report.source+' · '+new Date(report.reportedAt+19800000).toISOString().slice(0,16).replace('T',' ')+' IST'
  summary=[(example?'SIMULATION · ':'')+'Fog Mode · '+day.value+' IST',tag,station(one.from)+' → '+station(one.to)+' → '+station(two.to),
    fmt(one)+' / '+fmt(two),title,$('signalDetail').textContent,'At platform '+time(ready)+' · '+$('gap').textContent,
    $('signalAdvice').textContent,'Check with NTES. Timetable estimates only.'].join('\n')
  summary+='\n'+backups.map(r=>'Backup '+fmt(r)).join('\n')
  if(!$('metroOption').hidden)summary+='\nMetro estimate · '+$('metroCompare').textContent
  passData={one,two,backups,title,eta,ready,day:day.value,tag,gap:$('gap').textContent}
  $('pass').disabled=false
  $('railReminder').hidden=example||report.cancelled||!connectionReminder(day.value,one,two,station(one.to))
  $('passStatus').textContent='Keep a copy for patchy reception.'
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
 $('sampleRail').onclick=()=>{example=true;day.value=replay.trip.date;$('walkMin').value=5;$('walkMax').value=15;setup(0,true)}
 $('myRail').onclick=()=>{
  if(finder.hasJourney()){finder.close();return}
  example=false;day.value=currentDay();setup(0,true)
  if(first()&&first().start<dateMinutes()&&day.value<feed.end){
   day.stepUp();setup(0,true)
   $('nrContext').textContent='Today’s departures on this route have passed. Showing tomorrow in IST.'
  }
 }
 $('updateForm').onsubmit=e=>{
  e.preventDefault();revision++
  if(apply()&&window.matchMedia('(max-width:760px)').matches)$('nrAlert').scrollIntoView()
 }
 for(const id of ['nrDelay','age','walkMin','walkMax','cancel'])$(id).oninput=()=>{
  stopReplay();revision++;dirty=true;$('saved').textContent='Press Apply update to recalculate. The previous result is still shown.'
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
  if(dirty){$('passStatus').textContent='Apply your changes before copying.';return}
  try{await navigator.clipboard.writeText(summary);$('copyRail').textContent='Copied ✓'}catch{window.prompt('Copy plan',summary)}
 }
 $('stationWeather').onclick=async()=>{
  if(dirty){$('wxNote').textContent='Apply your changes before checking the forecast.';return}
  const id=++weatherId,one=first(),[place,latitude,longitude]=feed.stops[one.to]
  $('weatherHours').replaceChildren();$('weatherHours').hidden=true
  const when=one.arrive+(report?.delay||0)
  const stamp=new Date(Date.parse(day.value+'T00:00Z')+Math.floor(when/60)*3600000).toISOString().slice(0,16)
  $('stationWeather').disabled=true;$('wxNote').textContent='Checking '+place+'…'
  try{
   const query=new URLSearchParams({latitude,longitude,hourly:'visibility',timezone:'Asia/Kolkata',forecast_days:'7'})
   const r=await fetch('https://api.open-meteo.com/v1/forecast?'+query,{signal:AbortSignal.timeout(12000),referrerPolicy:'no-referrer'})
   if(!r.ok)throw Error()
   const p=await r.json()
   if(id!==weatherId)return
   const values=stationOutlook(p,stamp)
   if(!values){$('wxNote').textContent='No forecast for this arrival hour. The train estimates are unchanged.';return}
   $('wxNote').textContent=place+' · '+stamp.slice(0,10)+' · Hourly visibility around arrival (IST). Check for local differences.'
   $('weatherHours').hidden=false
   for(const [i,hour] of values.entries()){
    const cell=document.createElement('div'),label=document.createElement('small'),value=document.createElement('b')
    if(i===1)cell.className='arrivalHour'
    label.textContent=hour.stamp.slice(11)+(i===1?' · Arrival':hour.stamp.slice(0,10)===stamp.slice(0,10)?'':' · '+hour.stamp.slice(5,10))
    value.textContent=hour.metres===null?'No data':hour.metres.toLocaleString('en-IN')+' m'
    cell.append(label,value);$('weatherHours').append(cell)
   }
  }catch{if(id===weatherId)$('wxNote').textContent='Weather unavailable. Connection calculations still work.'}
  finally{if(id===weatherId)$('stationWeather').disabled=false}
 }
 $('saveCheck').onclick=()=>{
  const note=$('checkNote')
  if(dirty){note.textContent='Apply your changes first.';return}
  if(example||!report||report.cancelled||!first()||!second())return
  const calendar=connectionReminder(day.value,first(),second(),station(first().to))
  if(!calendar){note.textContent='Less than 30 minutes left. Check train status now.';return}
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([calendar],{type:'text/calendar;charset=utf-8'}))
  link.download='FogSense-check-'+day.value+'.ics'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),5000)
  note.textContent='Import the file and verify the 30-minute alert for #'+second().train+'. This reminder won’t track delays.'
 }
 $('pass').onclick=()=>{
  if(!passData||dirty){$('passStatus').textContent='Apply your changes before saving.';return}
  const {one,two,backups,title,eta,ready,day,tag,gap}=passData
  const canvas=document.createElement('canvas')
  canvas.width=1080;canvas.height=1220
  const c=canvas.getContext('2d')
  const ink='#302821',wine='#702820',cream='#fffdf7',muted='#696055'
  function text(value,y,size=38,color=ink,side='left',width=950){
   c.font='bold '+size+'px Lato, sans-serif';c.fillStyle=color;c.textAlign=side
   c.fillText(value,side==='left'?62:1018,y,width)
  }
  c.fillStyle=cream;c.fillRect(0,0,1080,1220)
  c.fillStyle=wine;c.fillRect(0,0,1080,325)
  text('FogSense',88,56,cream);text(day+' · IST',88,34,cream,'right')
  text(tag,163,33,'#ffcf79');text(title,270,65,cream)
  text(station(one.from)+' → '+station(one.to)+' → '+station(two.to),414,46)
  text('#'+one.train+' arrives '+time(eta),500)
  text('At platform '+time(ready),500,36,muted,'right',450)
  text('#'+two.train+' departs '+time(two.start),570)
  text(gap,570,38,wine,'right',420)
  text('Later trains to '+station(two.to),700,42,wine)
  if(!backups.length)text('No suitable later service found.',780,35)
  backups.forEach((r,i)=>{
   text('#'+r.train,785+i*74,39);text(time(r.start)+' → '+time(r.arrive),785+i*74,40,ink,'right')
  })
  text(feed.sample?'Fictional trains · Demonstration only':'Timetable snapshot only · +1d means the next day',1082,32,muted)
  text('Check service, platform and ticket before boarding.',1140,32,muted)
  const link=document.createElement('a')
  link.href=canvas.toDataURL('image/png')
  link.download='FogSense-'+(example?'example-':'')+day+'.png';link.click()
  $('passStatus').textContent='Image prepared. Recheck before travel.'
 }
 $('sampleRail').click()
 setInterval(()=>{if(!example)renderWatch()},30000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!example)renderWatch()})
}
