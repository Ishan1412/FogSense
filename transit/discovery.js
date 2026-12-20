// Local timetable search. Editing a query does not discard an open journey.
function mountFinder({$,feed,index,station,time,currentDay,stopReplay,selectTrip}){
 const button=$('findRailTrips'),panel=$('finderPanel'),form=$('findForm'),date=$('findDate')
 const from=$('findFrom'),to=$('findTo'),start=$('findStart'),end=$('findEnd')
 const lookup=new Map()
 const norm=s=>s.toLowerCase().trim().replace(/[ -]+/g,' ')
 const entries=Object.keys(feed.stops).sort((a,b)=>station(a).localeCompare(station(b)))
 for(const id of entries){
  lookup.set(norm(station(id)),id)
  if(boardCodes[id])lookup.set(norm(boardCodes[id]),id)
  $('railNames').append(new Option(boardCodes[id]||station(id),station(id)))
 }
 const originalTitle=$('railQuestion').textContent,originalLead=$('railLead').textContent
 const activeIds=['tripInputs','journeyLine','scenarios','trainPath','restoreTrip']
 let reserve=0,cacheDay='',rows=[],shown=0,options=[],previous=null,query=null
 date.min=feed.start;date.max=feed.end
 const say=(tag,label,cls)=>{
  const el=document.createElement(tag)
  el.textContent=label
  if(cls)el.className=cls
  return el
 }
 function close(){
  if(!previous)return
  for(const [id,hidden] of previous.states)$(id).hidden=hidden
  $('sampleRail').setAttribute('aria-pressed',String(previous.example))
  $('myRail').setAttribute('aria-pressed',String(!previous.example))
  $('nrContext').textContent=previous.context
  $('railQuestion').textContent=originalTitle;$('railLead').textContent=originalLead
  $('railMonitor').hidden=false
  panel.hidden=$('searchInputs').hidden=true
  button.setAttribute('aria-pressed','false')
  previous=null
 }
 function enter(){
  if(previous)return
  stopReplay()
  previous={states:activeIds.map(id=>[id,$(id).hidden]),example:$('sampleRail').getAttribute('aria-pressed')==='true',context:$('nrContext').textContent}
  for(const id of activeIds)$(id).hidden=true
  $('sampleRail').setAttribute('aria-pressed','false')
  $('myRail').setAttribute('aria-pressed','false')
  $('railMonitor').hidden=true
  $('searchInputs').hidden=panel.hidden=false
  $('railQuestion').textContent='Which train should I take?'
  $('railLead').textContent='Compare direct trains and connections. Build in some extra time for a foggy morning.'
  $('nrContext').textContent=entries.length+' stations · IST · Offline timetable'
  button.setAttribute('aria-pressed','true')
  if(!date.value){
   const today=currentDay(),next=new Date(Date.now()+19800000+86400000).toISOString().slice(0,10)
   date.value=today<feed.start?feed.start:today>=feed.end?feed.end:ist().slice(11,16)<'06:30'?today:next
   from.value=station('sonipat');to.value=station('ghaziabad')
  }
  search()
 }
 button.onclick=enter
 function addForecast(extra,legs,boardingDate){
  const single=legs.length===1
  const checks=[{id:legs[0].from,at:legs[0].start,role:'Board'},
   ...(!single?[{id:legs[0].to,at:legs[0].arrive,role:'Change'}]:[]),
   {id:legs.at(-1).to,at:legs.at(-1).arrive,role:'Arrive'}]
  const area=say('div','','routeForecast'),request=say('button','Check route weather ↗')
  const hint=say('small','Shares '+checks.length+' station coordinates with Open-Meteo. No train numbers or photos.')
  const values=say('div','','routeReadings')
  hint.setAttribute('role','status')
  area.append(request,hint,values)
  extra.append(area)
  request.onclick=async()=>{
   const days=(Date.parse(boardingDate)-Date.parse(currentDay()))/86400000
   values.replaceChildren()
   if(days<0||days>=7){hint.textContent='Choose a boarding date within the next seven days for weather.';return}
   request.disabled=true
   hint.textContent='Checking visibility at the scheduled times…'
   try{
    const positions=checks.map(s=>feed.stops[s.id])
    const query=new URLSearchParams({latitude:positions.map(p=>p[1]).join(','),longitude:positions.map(p=>p[2]).join(','),
     hourly:'visibility',timezone:'Asia/Kolkata',forecast_days:7})
    const r=await fetch('https://api.open-meteo.com/v1/forecast?'+query,{signal:AbortSignal.timeout(12000),referrerPolicy:'no-referrer'})
    if(!r.ok)throw Error()
    const result=railForecast(await r.json(),checks,boardingDate)
    if(!area.isConnected)return
    if(!result||result.every(x=>x===null))throw Error()
    for(const [i,step] of checks.entries()){
     const row=say('div','')
     row.append(say('small',step.role+' · '+time(step.at)),say('b',station(step.id)),say('span',result[i]===null?'Unavailable':result[i].toLocaleString('en-IN')+' m'))
     values.append(row)
    }
    hint.textContent='Open-Meteo · Checked '+ist().slice(11,16)+' IST. Estimated visibility at scheduled times. Local conditions may differ. Train times are unchanged.'
    request.textContent='Refresh weather ↗'
   }catch{
    hint.textContent='Weather unavailable. Try again later. The timetable still works offline.'
   }finally{request.disabled=false}
  }
 }
 function card({one,two,arrive,wait,tolerance},position){
  const legs=two?[one,two]:[one],dest=(two||one).to
  const wrap=say('article','','resultTrip'),row=say('div','','resultMain')
  const when=say('div','','resultTimes'),length=arrive-one.start
  when.append(say('b',time(one.start)+' → '+time(arrive)),say('small',(length>=60?Math.floor(length/60)+' h ':'')+length%60+' min'))
  const route=say('div','','resultRoute')
  route.append(say('b',two?'Change at '+station(one.to):'Direct to '+station(dest)),
    say('small',two?'#'+one.train+' → #'+two.train+' · '+wait+' min to change':'#'+one.train+' · Stay on board'))
  const note=say('div','','resultMargin')
  if(!position){
   const tag=query.mode==='late'?'Latest start':'First arrival'
   note.append(say('span',tag,'preferred'))
  }
  note.append(say('small',two?'Allows '+tolerance+' min of delay':'No platform change'))
  const action=say('button',two?'Check connection →':'View train ↓',two?'dark':'')
  row.append(when,route,note,action)
  const extra=say('div','','routeExtra'),holder=say('div','')
  const toggle=say('button','Route & stops ↓','routeToggle')
  extra.hidden=true
  extra.id='foundRoute'+position
  const opener=two?toggle:action
  opener.setAttribute('aria-expanded','false');opener.setAttribute('aria-controls',extra.id)
  opener.onclick=()=>{
   if(!holder.childElementCount)drawRailRoute(holder,legs,{feed,index,time})
   extra.hidden=!extra.hidden
   opener.setAttribute('aria-expanded',String(!extra.hidden))
   opener.textContent=extra.hidden?(two?'Route & stops ↓':'View train ↓'):'Hide stops ↑'
  }
  if(two){
   route.append(toggle)
   action.onclick=()=>{
    const chosen={date:query.date,from:one.from,via:one.to,to:two.to,
     first:one.train+'-'+one.start,second:two.train+'-'+two.start,maximum:query.walk,minimum:Math.min(5,query.walk)}
    close()
    selectTrip(chosen)
   }
  }
  const copy=say('button','Copy itinerary')
  const summary=['FogSense · '+query.date+' IST · Timetable only',
   ...legs.map(r=>'#'+r.train+' · '+station(r.from)+' '+time(r.start)+' → '+station(r.to)+' '+time(r.arrive)),
   ...(two?[wait+' min to change · '+tolerance+' min of delay allowed with a '+query.walk+' min walk and 5 min to board.']:[]),
   'Confirm the service and platform on NTES before travel.'].join('\n')
  copy.onclick=async()=>{
   try{await navigator.clipboard.writeText(summary);copy.textContent='Copied ✓'}
   catch{window.prompt('Copy itinerary',summary)}
  }
  extra.append(holder,copy)
  addForecast(extra,legs,query.date)
  wrap.append(row,extra)
  return wrap
 }
 function more(){
  const limit=Math.min(shown+4,options.length)
  while(shown<limit){$('foundTrips').append(card(options[shown],shown));shown++}
  $('findMore').hidden=shown>=options.length
  $('findMore').textContent='Show '+Math.min(4,options.length-shown)+' more departures'
 }
 function search(){
  const walk=$('findWalk').valueAsNumber,mode=$('findOrder').value
  $('cushion').disabled=$('findWalk').disabled=mode==='direct'
  $('finderHint').textContent=mode==='direct'?'Only trains that serve both stations without a change.':
    Number.isInteger(walk)&&walk>=1&&walk<=90?'We allow at least '+(walk+5+reserve)+' min to change. That includes '+walk+' min to walk, 5 min to board'+(reserve?' and '+reserve+' extra min for delays.':'.'):'Choose a walk between 1 and 90 minutes.'
  const a=lookup.get(norm(from.value)),b=lookup.get(norm(to.value))
  const after=minute(start.value)
  const deadline=end.value?minute(end.value):Infinity
  const before=deadline<after?deadline+1440:deadline
  $('foundTrips').replaceChildren()
  $('findMore').hidden=true
  $('resetRail').hidden=false
  options=[];shown=0
  const heading=$('foundHeading'),note=$('foundNote')
  function empty(title,message){heading.textContent=title;note.textContent=message}
  if(!a||!b)return empty('Choose two stations','Type a station name and choose a match from the list.')
  if(a===b)return empty('Choose a different destination','Your starting point and destination are the same.')
  if(!date.validity.valid)return empty('Choose a travel date','The timetable runs from 4 December 2026 to 4 December 2027.')
  if(!start.validity.valid||!end.validity.valid||before===after||!$('findWalk').validity.valid)
   return empty('Check the trip details','Choose a start time, a different arrival time and a walk of 1–90 minutes.')
  if(date.value<currentDay())return empty('That boarding day has passed','Choose today or a later date.')
  const floor=date.value===currentDay()?Math.max(after,minute(ist().slice(11,16))):after
  if(cacheDay!==date.value){rows=index.services(date.value);cacheDay=date.value}
  query={date:date.value,from:a,to:b,after:floor,before,walk:mode==='direct'?15:walk,reserve:mode==='direct'?0:reserve,mode}
  options=findJourneys(rows,query)
  if(!options.length){
   const relaxed=findJourneys(rows,{...query,mode:'all',reserve:0,before:Infinity})[0]
   const message=relaxed?'Without the deadline, extra delay allowance or direct filter, the earliest arrival is '+time(relaxed.arrive)+'.':
    'Try an earlier start, a different boarding date or a nearby station. This timetable includes suburban services only.'
   return empty('No trains fit this search',message)
  }
  heading.textContent=station(a)+' → '+station(b)
  const count=options.filter(t=>!t.two).length
  note.textContent=options.length+' departure'+(options.length===1?'':'s')+' · '+count+' direct · From '+time(floor)+
    (before===Infinity?'':' · Arrive by '+time(before))+' · '+date.value+' IST'
  $('resetRail').hidden=!reserve&&mode==='all'&&!end.value&&walk===15
  more()
 }
 function extra(minutes){
  reserve=minutes
  for(const b of $('cushion').querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.dataset.extra===minutes))
 }
 $('findMore').onclick=more
 $('swapRail').onclick=()=>{const temp=from.value;from.value=to.value;to.value=temp;search()}
 $('resetRail').onclick=()=>{
  end.value='';$('findWalk').value=15;$('findOrder').value='all';extra(0);search()
 }
 for(const b of $('cushion').querySelectorAll('button'))b.onclick=()=>{extra(+b.dataset.extra);search()}
 for(const input of [from,to])input.onfocus=()=>input.select()
 form.oninput=search
 form.onchange=search
 form.onsubmit=e=>{e.preventDefault();search();$('foundHeading').focus()}
 return {close,hasJourney:()=>previous&&!previous.example}
}
