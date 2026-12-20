// Editable station picker with a keyboard-accessible list. Keep stations with
// the same name on different networks distinct, including Ghaziabad.
function makePicker(input,list,places,initial,changed){
 const codes=new Map(Object.entries(boardCodes).map(([key,code])=>['r:'+key,code]))
 const simplify=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,' ').trim()
 const synonyms={'p:iiit':['iiitd','iiit d','iiit'], 'r:sonipat':['sonepat'], 'r:gurugram':['gurgaon'],
  'r:old_delhi':['delhi junction'], 'm:rajiv_chowk':['cp','connaught place'], 'r:hazrat_nizamuddin':['nizamuddin']}
 const choices=Array.from(places.values(),p=>{
  const label=p.name+' · '+p.kind,normal=simplify(p.name),code=codes.get(p.key)||''
  const terms=[normal,simplify(label),code.toLowerCase(),...(synonyms[p.key]||[])]
  if(normal.includes(' sector '))terms.push(normal.replace(' sector ',' '),normal.replace(' sector ',' sec '))
  return {...p,label,normal,code,terms:terms.filter(Boolean)}
 })
 const lookup=new Map(choices.map(p=>[p.key,p]))
 let matches=[],highlight=-1
 function find(text){
  const q=simplify(text)
  const score=p=>!q?(p.key===initial?0:10):p.terms.includes(q)?0:
    p.normal.startsWith(q)?1:p.normal.includes(q)?2:p.terms.some(t=>t.includes(q))?3:10
  return choices.map(p=>({p,rank:score(p)})).filter(r=>!q||r.rank<10)
   .sort((a,b)=>a.rank-b.rank||a.p.name.localeCompare(b.p.name)).slice(0,9).map(r=>r.p)
 }
 function hide(){
  list.hidden=true;input.setAttribute('aria-expanded','false')
  input.removeAttribute('aria-activedescendant');highlight=-1
 }
 function use(key){
  const p=lookup.get(key)
  if(!p)return
  input.value=p.label
  input.removeAttribute('aria-invalid')
  hide()
 }
 function value(){
  const q=simplify(input.value)
  if(!q)return null
  const exact=choices.filter(p=>p.terms.includes(q))
  return exact.length===1?exact[0].key:null
 }
 function mark(i){
  if(!matches.length)return
  highlight=(i+matches.length)%matches.length
  for(const [idx,opt] of [...list.children].entries())opt.setAttribute('aria-selected',String(idx===highlight))
  const sel=list.children[highlight]
  input.setAttribute('aria-activedescendant',sel.id)
  sel.scrollIntoView({block:'nearest'})
 }
 function open(text){
  matches=find(text);list.replaceChildren();highlight=-1
  input.removeAttribute('aria-activedescendant')
  input.setAttribute('aria-expanded','true');list.hidden=false
  for(const [i,p] of matches.entries()){
   const opt=document.createElement('div'),label=document.createElement('span'),network=document.createElement('small')
   label.textContent=p.name;network.textContent=p.kind+(p.code?' · '+p.code:'')
   opt.id=list.id+'-'+i;opt.setAttribute('role','option');opt.setAttribute('aria-selected','false')
   opt.append(label,network)
   opt.onmousedown=e=>e.preventDefault()
   opt.onclick=()=>{use(p.key);changed()}
   list.append(opt)
  }
  if(!matches.length)list.textContent='No match. Try another spelling or station code.'
 }
 input.oninput=()=>{input.removeAttribute('aria-invalid');open(input.value);changed(true)}
 input.onfocus=()=>input.select()
 input.onclick=()=>{input.select();open(input.value)}
 input.onblur=()=>{hide();const key=value();if(key){const typed=input.value;use(key);if(typed!==input.value)changed()}}
 input.onkeydown=e=>{
  if(e.key==='Escape'){hide();return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault()
   if(list.hidden)open(input.value)
   mark(highlight<0?(e.key==='ArrowDown'?0:matches.length-1):highlight+(e.key==='ArrowDown'?1:-1))
  }
  if(e.key==='Enter'&&!list.hidden&&matches.length){
   e.preventDefault()
   use(matches[Math.max(highlight,0)].key);changed()
  }
 }
 use(initial)
 return {value,use,hide}
}

// Only stable trip preferences are saved. No weather, observed delay, access
// code or exact travel date is stored here.
function savedCommutes({by,engine,load,describe}){
 const key='fogsense.commute.v1',container=by('savedList')
 function valid(t){
  return t&&engine.places.has(t.from)&&engine.places.has(t.to)&&t.from!==t.to&&
   Number.isInteger(t.deadline)&&t.deadline>=0&&t.deadline<1440&&[10,0,5,15,20,30,45,60].includes(t.buffer)&&
   [70,50,40].includes(t.pace)&&[600,1000,1400,2000].includes(t.maxWalk)
 }
 function read(){
  try{
   const raw=JSON.parse(localStorage.getItem(key)||'[]')
   return Array.isArray(raw)?raw.filter(valid).slice(0,6):[]
  }catch{return []}
 }
 const identity=t=>[t.from,t.to,t.deadline].join('|')
 function write(entries){
  try{
   if(entries.length)localStorage.setItem(key,JSON.stringify(entries))
   else localStorage.removeItem(key)
   return true
  }catch{return false}
 }
 function show(){
  const entries=read()
  container.replaceChildren()
  by('saveCount').textContent=entries.length?'('+entries.length+')':''
  const status=document.createElement('small')
  status.textContent=entries.length?'Saved on this device. Choose a trip to use it with the selected date.':'Save up to six regular trips here. Your travel date and delay scenarios stay out of the saved list.'
  container.append(status)
  for(const t of entries){
   const row=document.createElement('div'),use=document.createElement('button'),remove=document.createElement('button')
   use.textContent=describe(t)
   use.type=remove.type='button'
   remove.textContent='Remove'
   remove.setAttribute('aria-label','Remove '+use.textContent)
   use.onclick=()=>{load(t);by('savedMenu').click()}
   remove.onclick=()=>{
    if(write(entries.filter(a=>identity(a)!==identity(t))))show()
    else status.textContent='This browser blocked the change.'
   }
   row.append(use,remove);container.append(row)
  }
 }
 function save({from,to,deadline,buffer,pace,maxWalk}){
  const trip={from,to,deadline,buffer,pace,maxWalk}
  const rows=read().filter(t=>identity(t)!==identity(trip))
  if(rows.length===6)return 'You have six saved trips. Remove one in Saved trips before adding another.'
  if(!valid(trip)||!write([trip,...rows]))return 'Storage is blocked. Copy the plan instead.'
  show();return 'Saved on this device. Open Saved trips to use it again.'
 }
 show()
 return {save,show}
}

// The exported calendar contains the visible itinerary and one relative alarm.
function commuteCalendar(trip,title,details,lead,now){
 const midnight=Date.parse(trip.date+'T00:00:00+05:30')
 const start=midnight+trip.depart*60000,finish=midnight+trip.arrive*60000
 if(!Number.isFinite(start)||!Number.isFinite(finish)||start>=finish||start-lead*60000<=now)return null
 const utc=ms=>new Date(ms).toISOString().slice(0,19).replace(/[-:]/g,'')+'Z'
 const escape=s=>s.replace(/([\\,;])/g,'\\$1').replace(/\r\n?|\n/g,'\\n')
 const enc=new TextEncoder()
 function fold(s){
  let line='',len=0
  for(const c of s){
   const n=enc.encode(c).length
   if(len+n>75){line+='\r\n ';len=1}
   line+=c;len+=n
  }
  return line
 }
 const uid=[trip.from,trip.to,utc(start),trip.delay].join('-').replace(/[^a-zA-Z0-9_-]/g,'')
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FogSense//Commute//EN','BEGIN:VEVENT',
  'UID:'+uid+'@fogsense.local','DTSTAMP:'+utc(now),'DTSTART:'+utc(start),'DTEND:'+utc(finish),
  'SUMMARY:'+escape('FogSense · '+title),'DESCRIPTION:'+escape(details),'BEGIN:VALARM','ACTION:DISPLAY',
  'TRIGGER:-PT'+lead+'M','DESCRIPTION:'+escape('Check your route to '+title),'END:VALARM','END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n')
}

// Sample outdoor points at their own times, preserving separate station keys.
function outdoorChecks(trip){
 const checks=[{id:trip.from,at:trip.depart,role:'Start'}]
 for(const l of trip.legs){
  if(l.type==='outside'||(l.type==='exit'&&l.distance))checks.push({id:l.from,at:l.start,role:'Walk'})
 }
 checks.push({id:trip.to,at:trip.arrive,role:'Arrival'})
 return checks
}
if(typeof module!=='undefined')module.exports={commuteCalendar,outdoorChecks}
