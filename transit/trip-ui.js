// Run inside the offline app, using the same services, IST clock and forecast
// interpolation as Fog Mode. No network requests are made on initial load.
function mountCommute(){
 const feed=JSON.parse(by('nr-data').textContent)
 const engine=createCommute(graph,feed,suburbanRuns,router.next)
 const name=k=>engine.places.get(k).name
 const rideName=l=>l.train?'#'+l.train:graph.routes[l.line][0].replace(/ \(.*/,'')
 const color=l=>l.train?'#a03424':'#'+graph.routes[l.line][1]
 const map=createTripMap({engine,graph,feed,by,clock,color,rideName})
 const day=by('commuteDate'),end=by('commuteEnd'),buffer=by('commuteBuffer'),pace=by('commutePace'),walk=by('commuteWalk')
 const start=makePicker(by('departPlace'),by('departOptions'),engine.places,'r:sonipat',changed)
 const goal=makePicker(by('arrivePlace'),by('arriveOptions'),engine.places,'p:iiit',changed)
 const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e}
 const put=(id,text)=>by(id).textContent=text
 const title=t=>{
  const label=k=>name(k)+(name(t.from)===name(t.to)?' ('+engine.places.get(k).kind+')':'')
  return label(t.from)+' → '+label(t.to)
 }
 const duration=n=>n<60?n+' min':Math.floor(n/60)+' hr'+(n%60?' '+n%60+' min':'')
 const dateLabel=s=>new Date(s+'T00:00Z').toLocaleDateString('en-IN',{weekday:'short',month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
 const saved=savedCommutes({by,engine,load,describe:t=>title(t)+' · by '+clock(t.deadline)})
 const tomorrow=ist(Date.now()+86400000).slice(0,10)
 // A repeatable example for the public release. Regular planning keeps the normal date checks.
 const demoDay='2026-12-21'
 let replaying=!!feed.sample
 const sampleDay=by('sampleDay')
 sampleDay.hidden=!feed.sample
 sampleDay.onclick=()=>{
  replaying=true;start.use('r:sonipat');goal.use('p:iiit');day.value=demoDay;end.value='10:00'
  buffer.value='10';pace.value='70';walk.value='1400';delay=15;changed()
  if(shown)by('commuteTitle').focus()
 }
 day.min=engine.minDate;day.max=engine.maxDate
 day.value=replaying?demoDay:tomorrow<day.min?day.min:tomorrow>day.max?day.max:tomorrow
 let delay=15,excluded='',alternate=false,laterStart=null,shown,requestId=0,editing=false
 const delayTest=setupDelayCheck({by,engine,clock,sample:feed.sample,choose:d=>{
  delay=d;calculate();if(shown)by('commuteTitle').focus()
 }})
 function load(t){
  start.use(t.from);goal.use(t.to)
  end.value=clock(t.deadline);buffer.value=t.buffer;pace.value=t.pace;walk.value=t.maxWalk
  delay=0;changed()
 }
 function hideResult(text){
  clearTimeout(debounce);requestId++
  shown=null;by('journeyResult').hidden=true
  put('commuteNotice',text);by('commuteNotice').hidden=!text
 }
 function changed(typing=false){
  editing=typing;alternate=false;laterStart=null;excluded='';by('avoidNotice').hidden=true
  if(typing)hideResult('Choose a station or campus to update the plan.')
  else calculate()
 }
 by('commuteForm').onsubmit=e=>{
  e.preventDefault();start.hide();goal.hide();editing=false;alternate=false;laterStart=null;calculate()
  if(shown)by('commuteTitle').focus()
 }
 by('restoreService').onclick=()=>{changed();if(shown)by('commuteTitle').focus()}
 by('flipJourney').onclick=()=>{
  const a=start.value(),b=goal.value()
  if(a&&b){start.use(b);goal.use(a)}
  changed()
 }
 day.onchange=()=>{replaying=!!feed.sample&&day.value===demoDay;changed()}
 for(const field of [end,buffer,pace,walk])field.onchange=()=>{
  editing=false;alternate=false;laterStart=null;calculate()
 }
 for(const id of ['tuneTrip','savedMenu']){
  const btn=by(id),panel=by(btn.getAttribute('aria-controls'))
  btn.onclick=()=>{panel.hidden=!panel.hidden;btn.setAttribute('aria-expanded',String(!panel.hidden));if(id==='savedMenu')saved.show()}
 }
 function margin(t){
  return t.slack<0?-t.slack+' min late':!t.slack?'At deadline':t.slack+' min early'
 }
 function startInstruction(t){
  const ride=t.rides[0]
  if(!ride)return 'Allow '+duration(t.arrive-t.depart)+' to walk to '+name(t.to)+'.'
  const board=ride.train?'Board '+rideName(ride):'Take the '+rideName(ride)
  return board+' at '+name(ride.from)+' '+(ride.train?'at ':'around ')+clock(ride.start)+'.'
 }
 function describe(l){
  const a=name(l.from),b=name(l.to),dist=l.distance?unit(l.distance):'',time=duration(l.end-l.ready)
  switch(l.type){
   case 'rail':
   case 'metro': {
    const wait=l.start-l.ready
    return [rideName(l)+' · '+a+' → '+b,[
     l.train?(l.delay?'Includes '+l.delay+' min simulated delay':'Scheduled times'):'Towards '+name(l.direction),
     wait?'Allow '+duration(wait)+' to wait':'', 'Get off at '+clock(l.end)
    ].filter(Boolean).join(' · ')]
   }
   case 'enter':return [dist?'Walk to '+b:'Enter '+a, [dist,time+' including entry'+(l.to.startsWith('r:')?' and boarding':'')].filter(Boolean).join(' · ')]
   case 'exit':return [dist?'Walk from '+a+' to '+b:'Exit '+b,[dist,time+' including exit'].filter(Boolean).join(' · ')]
   case 'change':return ['Change trains at '+a,time+' to switch platforms and board']
   case 'transfer':return [a===b?'Change lines at '+a:'Transfer from '+a+' to '+b,time+' for the interchange']
   case 'outside':return ['Walk from '+a+' ('+engine.places.get(l.from).kind+') to '+b+' ('+engine.places.get(l.to).kind+')',
    dist+' · '+time+' including exit and entry'+(l.to.startsWith('r:')?' and boarding':'')]
  }
 }
 function timeline(t){
  const steps=by('commuteSteps')
  steps.replaceChildren()
  let distance=0
  for(const l of t.legs){
   const [label,detail]=describe(l),li=node('li',''),info=node('div','')
   li.append(node('time',clock(l.start)),info)
   if(l.stops){
    const i=t.rides.indexOf(l),focus=node('button',label)
    focus.dataset.ride=i;focus.title='Show this ride on the map'
    focus.onclick=()=>{map.focus(i);by('mapTitle').scrollIntoView({block:'center'})}
    li.style.setProperty('--leg',color(l))
    info.append(focus,node('small',detail))
    const stops=node('details','')
    const count=l.stops.length-1
    stops.append(node('summary',count+' stop'+(count===1?'':'s')),node('p',l.stops.map(name).join(' → ')))
    info.append(stops)
   }else{
    distance+=l.distance
    info.append(node('b',label),node('small',detail))
    if(l.distance){
     const point=k=>{const p=engine.places.get(k);return [p.name,p.lat,p.lon]}
     const link=node('a','Walking directions ↗')
     link.setAttribute('aria-label','Open Google Maps walking directions from '+name(l.from)+' to '+name(l.to))
     link.href=maps(point(l.from),point(l.to),'walking')
     link.target='_blank';link.rel='noopener noreferrer'
     info.append(link)
    }
   }
   steps.append(li)
  }
  const final=node('li','')
  final.append(node('time',clock(t.arrive)),node('b','Arrive at '+name(t.to)))
  steps.append(final)
  put('tripStats',t.rides.length+' ride'+(t.rides.length===1?'':'s')+(distance?' · ~'+unit(distance)+' outside':''))
 }
 let debounce,cacheKey,optionsCache
 const slider=by('delaySlider')
 slider.oninput=()=>{
  clearTimeout(debounce)
  put('selectedDelay','+'+slider.value+' min')
  debounce=setTimeout(()=>{delay=+slider.value;calculate()},100)
 }
 slider.onchange=()=>{
  clearTimeout(debounce)
  if(delay!==+slider.value){delay=+slider.value;calculate()}
 }
 function scenarios(q,options,t){
  const applicable=t.rides.some(l=>l.train)||options.some(o=>o.trip?.rides.some(l=>l.train))
  by('scenarioBox').hidden=!applicable;by('metroOnly').hidden=applicable
  if(!applicable){
   put('metroOnly',(t.rides.length?'No suburban train on this route. We allow a full interval on frequency-based lines. ':'A walking connection is available. ')+
    (t.meets?(q.buffer?'Your '+q.buffer+' min arrival buffer fits.':'You can make your deadline.'):'Try a later deadline or another date.'))
   return
  }
  slider.value=delay
  put('selectedDelay','+'+delay+' min')
  slider.setAttribute('aria-valuetext',delay+' minutes late')
  put('limitValue',t.delayLimit===null?'No rail leg here':t.delayLimit<0?'Buffer unavailable':
   'This route fits up to +'+t.delayLimit+' min'+(t.delayLimit===180?' or more':''))
  const buttons=by('delayChoices')
  buttons.replaceChildren()
  for(const o of options){
   const b=node('button','')
   b.append(node('span',o.delay?'+'+o.delay+' min':'On time'),node('b',o.trip?(o.trip.meets?clock(o.trip.depart):o.trip.slack>=0?'Tight':'Late'):'No trip'))
   b.disabled=!o.trip
   b.setAttribute('aria-label',(o.delay?o.delay+' minute delay':'On time')+(o.trip?', start at '+clock(o.trip.depart)+', arrive at '+clock(o.trip.arrive)+(o.trip.meets?'':', misses target'):', no trip'))
   b.setAttribute('aria-pressed',String(delay===o.delay))
   b.onclick=()=>{
    delay=o.delay;calculate()
    by('delayChoices').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
   }
   buttons.append(b)
  }
  const next=options.find(o=>o.delay>delay&&(!o.trip?.meets||o.trip.depart<t.depart))
  const initial=options[0].trip
  let advice='Times show when to leave for each delay. '
  if(alternate)advice='These departures are the next options after '+clock(laterStart-1)+'.'
  else if(!t.meets)advice=t.slack<0?'The earliest arrival misses your deadline by '+duration(-t.slack)+'.':'You make the deadline but lose '+duration(q.buffer-t.slack)+' of your buffer.'
  else if(next){
   const rail=next.trip?.rides.find(l=>l.train)
   advice='At +'+next.delay+' min, '+(next.trip?.meets?'leave '+duration(t.depart-next.trip.depart)+' earlier'+(rail?' for '+rideName(rail):'')+'.':'the arrival buffer no longer fits.')
  }else if(initial&&initial.depart>t.depart)advice='Leave '+duration(initial.depart-t.depart)+' earlier than the on-time plan to keep your buffer.'
  else advice='The times above show when to leave for each delay.'
  put('choiceAdvice',advice)
 }
 function backup(q,t){
  const btn=by('showLater'),first=t.rides[0]
  const trains=[...new Set(t.rides.filter(l=>l.train).map(l=>l.train))]
  by('cancellation').hidden=!!excluded||!trains.length
  by('excludeOptions').replaceChildren(...trains.map(train=>{
   const exclude=node('button','Avoid #'+train)
   exclude.onclick=()=>{
    excluded=train;alternate=false;laterStart=null
    put('avoidedTrain','Excluding #'+train+' from this search.')
    by('avoidNotice').hidden=false
    calculate();by('restoreService').focus()
   }
   return exclude
  }))
  by('backupPlan').hidden=!first&&!alternate
  if(alternate){
   put('backupDetails','Showing the next option starting after '+clock(laterStart-1)+'.')
   btn.hidden=false;btn.textContent='Return to original plan'
   btn.onclick=()=>{alternate=false;laterStart=null;calculate();if(shown)by('commuteTitle').focus()}
   return
  }
  if(!first)return
  const after=first.start+1
  const alt=engine.plan({...q,method:'first',earliest:after})
  btn.hidden=!alt
  put('backupDetails',alt?'From the entrance at '+clock(alt.depart)+'. '+startInstruction(alt)+' Arrival around '+clock(alt.arrive)+' ('+margin(alt)+').':'No later route found for this day. Try the next travel date.')
  btn.textContent='See next option →'
  btn.onclick=()=>{laterStart=after;alternate=true;calculate();if(shown)by('commuteTitle').focus()}
 }
 function walking(q,t){
  const target=q.pace===70?50:70
  const trial=engine.plan({...q,pace:target})
  const action=by('tryPace')
  const applicable=t.legs.some(l=>l.distance>0)
  by('walkCompare').hidden=action.hidden=!applicable
  if(!applicable)return
  action.hidden=!trial
  const slower=target===50
  const descriptor=slower?'Walking more slowly':'At standard pace'
  const delta=trial?trial.depart-t.depart:0
  const how=delta===0?'keep the same start':'start '+duration(Math.abs(delta))+(delta>0?' later':' earlier')
  put('walkCompare',trial?descriptor+' ('+target+' m/min), '+how+' and arrive around '+clock(trial.arrive)+' ('+margin(trial)+').':
   'No route found at '+target+' m/min.')
  action.textContent=slower?'Use slower walking pace':'Use standard walking pace'
  action.onclick=()=>{pace.value=target;calculate();if(shown)by('commuteTitle').focus()}
 }
 function weather(t){
  const checks=outdoorChecks(t),btn=by('commuteWeather'),rows=by('walkReadings')
  const revision=++requestId,today=ist().slice(0,10)
  rows.replaceChildren()
  btn.disabled=t.date<today||t.date>ist(Date.now()+6*86400000).slice(0,10)
  put('weatherPrompt',btn.disabled?'Forecasts cover today and the next six days.':'Check the start, outdoor transfers and arrival. Only these coordinates are sent to Open-Meteo when you check.')
  btn.onclick=async()=>{
   btn.disabled=true;rows.replaceChildren()
   put('weatherPrompt','Checking visibility…')
   const params=new URLSearchParams({latitude:checks.map(c=>engine.places.get(c.id).lat).join(','),
    longitude:checks.map(c=>engine.places.get(c.id).lon).join(','),hourly:'visibility',timezone:'Asia/Kolkata',forecast_days:7})
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000)
   try{
    const r=await fetch('https://api.open-meteo.com/v1/forecast?'+params,{signal:controller.signal,referrerPolicy:'no-referrer'})
    if(!r.ok)throw Error()
    const readings=railForecast(await r.json(),checks,t.date)
    if(revision!==requestId)return
    if(!readings?.some(Number.isFinite))throw Error()
    const lowest=Math.min(...readings.filter(Number.isFinite))
    put('weatherPrompt','Lowest available estimate · '+unit(lowest)+' · checked '+ist().slice(11,16)+' IST')
    for(const [i,c] of checks.entries()){
     const row=node('div',''),value=readings[i]
     row.append(node('span',clock(c.at)+' · '+name(c.id)),node('b',value===null?'Unavailable':unit(value)))
     rows.append(row)
    }
   }catch{
    if(revision===requestId)put('weatherPrompt','Forecast unavailable. Your offline timetable still works. Try again later.')
   }finally{clearTimeout(timer);if(revision===requestId)btn.disabled=false}
  }
 }
 function summary(t){
  return [title(t)+' · '+dateLabel(t.date)+' IST','Start '+clock(t.depart)+' · Arrive ~'+clock(t.arrive)+' · Deadline '+clock(t.deadline),
   ...(t.rides.some(l=>l.train)?['Simulated delay +'+t.delay+' min per suburban ride']:[]),
   ...t.legs.map(l=>clock(l.start)+' '+describe(l).join(' · ')),feed.sample?'FogSense · Fictional sample trains. Do not use for travel.':'FogSense · Timetable estimate. Confirm service before travel.'].join('\n')
 }
 by('saveCommute').onclick=()=>{if(shown)put('commuteAction',saved.save(shown.q))}
 by('saveSnapshot').onclick=()=>{
  if(!shown)return
  try{
   const {t,q}=shown
   const context=[feed.sample?'Sample trains':'',t.rides.some(l=>l.train)?'Simulated +'+t.delay+' min per train':'Timetable estimate',
    q.buffer+' min buffer',q.pace+' m/min',q.excludeTrain?'Excluding #'+q.excludeTrain:'',alternate?'Next option':''].filter(Boolean).join(' · ')
   const canvas=tripCard({t,title:title(t),date:dateLabel(t.date),describe,color,clock,margin:margin(t),context,
    backup:!alternate&&t.rides.length?by('backupDetails').textContent:'',
    limit:t.delayLimit!==null&&t.delayLimit>=0?'Delay limit for this route and buffer · +'+t.delayLimit+' min':''})
   const link=node('a','')
   link.href=canvas.toDataURL('image/png')
   if(!link.href.startsWith('data:image/png'))throw Error()
   link.download='FogSense-plan-'+t.date+'.png'
   link.click();put('commuteAction','Image ready. Recheck the timetable before leaving.')
  }catch{put('commuteAction','Couldn’t save an image. Use Copy plan to keep the text.')}
 }
 by('copyCommute').onclick=async()=>{
  if(!shown)return
  const text=summary(shown.t)
  try{await navigator.clipboard.writeText(text);put('commuteAction','Plan copied.')}
  catch{window.prompt('Copy this plan',text)}
 }
 by('remindCommute').onclick=()=>{
  if(!shown)return
  const {t}=shown
  const ics=commuteCalendar(t,title(t),summary(t),15,Date.now())
  if(!ics){put('commuteAction','Choose a departure more than 15 minutes from now.');return}
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'}));link.download='FogSense-'+t.date+'.ics'
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),20000)
  put('commuteAction','Import the file into your calendar and check notifications for a 15-minute reminder. The plan won’t update automatically.')
 }
 function calculate(){
  clearTimeout(debounce)
  const from=start.value(),to=goal.value(),date=day.value,now=ist(),today=now.slice(0,10)
  const current=!replaying&&date===today?minute(now.slice(11,16))+1:0
  const q={from,to,date,excludeTrain:excluded,deadline:minute(end.value),buffer:+buffer.value,delay,pace:+pace.value,maxWalk:+walk.value,
   earliest:Math.max(current,laterStart||0),method:alternate?'first':'latest'}
  put('preferencesText','Options · '+q.buffer+' min buffer')
  if(!from||!to){
   by(!from?'departPlace':'arrivePlace').setAttribute('aria-invalid','true')
   return hideResult('Choose both places from the suggestions. Rail and Metro stations can share a name.')
  }
  if(from===to)return hideResult('Choose a different destination to plan a journey.')
  if(!engine.validDay(date))return hideResult('Choose a date between '+dateLabel(day.min)+' and '+dateLabel(day.max)+'.')
  if(!replaying&&date<today)return hideResult('That date has passed. Choose today or a later date.')
  if(!Number.isInteger(q.deadline))return hideResult('Enter an arrival time in IST.')
  // Only the slider changes between adjacent minute-by-minute trials.
  const key=JSON.stringify({...q,delay:0})
  if(cacheKey!==key){
   optionsCache=[0,15,30,45].map(d=>({delay:d,trip:engine.plan({...q,delay:d})}))
   cacheKey=key
  }
  const options=optionsCache
  const t=options.find(o=>o.delay===delay)?.trip??engine.plan(q)
  if(!t){
   if(alternate){alternate=false;laterStart=null;return calculate()}
   hideResult('No same-day route found. Try another date or increase the outdoor walking limit in Options.')
   if(delay&&options[0].trip){
    const reset=node('button','Show on-time plan')
    reset.onclick=()=>{delay=0;calculate()}
    by('commuteNotice').append(' ',reset)
   }
   return
  }
  shown={q,t};by('commuteNotice').hidden=true;by('journeyResult').hidden=false
  put('commuteAction','')
  put('commuteTitle',title(t));put('tripDay',(replaying?'Example · ':'')+dateLabel(t.date)+' · by '+clock(t.deadline)+' IST')
  by('commuteTicket').classList.toggle('tight',!t.meets)
  put('journeyType',feed.sample&&t.rides.some(l=>l.train)?(alternate?'Sample · next trip':t.latest?'Sample timetable':'Sample · earliest'):alternate?'Next option':t.latest?'Timetable estimate':'Earliest arrival')
  put('arrivalMargin',margin(t));put('departLabel',t.latest?'Leave by':'Start at')
  put('departTime',clock(t.depart));put('arriveTime',clock(t.arrive));put('durationTotal',duration(t.arrive-t.depart))
  put('firstMove',startInstruction(t))
  scenarios(q,options,t);delayTest(q,t);timeline(t);map.update(t);backup(q,t);walking(q,t);weather(t)
 }
 function refresh(){
  if(!replaying&&!editing&&shown&&(day.value<ist().slice(0,10)||day.value===ist().slice(0,10)&&shown.t.depart<=minute(ist().slice(11,16))))calculate()
 }
 setInterval(()=>{if(!by('commute').hidden&&!document.hidden)refresh()},30000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!by('commute').hidden)refresh()})
 by('planTab').addEventListener('click',refresh)
 calculate()
}
