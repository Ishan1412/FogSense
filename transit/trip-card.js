// A phone-readable snapshot. Measure wrapping before allocating the final
// bitmap so longer route names and the last leg never disappear.
function tripCard({t,title,date,describe,color,clock,margin,backup,context,limit}){
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
 const ink='#302821',muted='#61594d',green='#153f39',paper='#fffdf7',gold='#ffcf79'
 const main=t.meets?green:'#702820'
 const serif="Georgia, 'Liberation Serif', serif"
 const sans='Lato, system-ui, sans-serif'
 const font=(size,bold,family)=> (bold?'bold ':'')+size+'px '+family
 function wrap(text,width,size,bold=true,family=sans){
  c.font=font(size,bold,family)
  const lines=[]
  let current=''
  for(const word of text.split(' ')){
   const next=current?current+' '+word:word
   if(current&&c.measureText(next).width>width){lines.push(current);current=word}
   else current=next
  }
  if(current)lines.push(current)
  return lines
 }
 const heading=wrap(title,970,57,true,serif)
 const info=wrap(context,970,33,false)
 const extra=backup?wrap(backup,890,34,false):[]
 const header=352+heading.length*68+info.length*44
 let y=header+76
 const rows=t.legs.map(l=>{
  const [label,detail]=describe(l)
  const lines=wrap(label,780,37)
  const notes=wrap(detail,780,32,false)
  const top=y
  y+=lines.length*46+notes.length*41+39
  return {top,lines,notes,leg:l}
 })
 const last=y
 y+=70
 const bottom=y+(extra.length?extra.length*42+146:0)
 canvas.width=1080;canvas.height=bottom+162
 if(canvas.height>8100)throw Error('Plan too long for a phone snapshot')
 function fill(x,y,w,h,paint){c.fillStyle=paint;c.fillRect(x,y,w,h)}
 function line(text,x,y,size,paint=ink,bold=true,align='left',family=sans,width=970){
  c.font=font(size,bold,family);c.fillStyle=paint;c.textAlign=align;c.fillText(text,x,y,width)
 }
 function dot(x,y,r,paint){
  c.fillStyle=paint;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
 }
 fill(0,0,1080,canvas.height,paper)
 fill(0,0,1080,header,main)
 dot(79,60,22,gold)
 for(let i=0;i<3;i++)fill(36+7*i,58+i*10,56,5,main)
 line('FogSense',116,76,48,paper,true,'left',serif)
 line(date+' · IST',1026,74,32,paper,true,'right')
 fill(54,110,972,2,'#ffffff55')
 heading.forEach((s,i)=>line(s,54,184+i*68,57,paper,true,'left',serif))
 const tick=heading.length*68+177
 line(t.latest?'LEAVE BY':'START AT',54,tick,29,gold)
 line('ARRIVE AROUND',1026,tick,29,gold,true,'right')
 line(clock(t.depart),54,tick+102,108,paper,true,'left',serif)
 line(clock(t.arrive),1026,tick+102,108,paper,true,'right',serif)
 line(margin,540,tick+62,35,paper,true,'center')
 fill(360,tick+86,360,4,gold);dot(360,tick+88,8,gold);dot(720,tick+88,8,gold)
 info.forEach((s,i)=>line(s,54,tick+160+i*44,33,paper,false))
 for(const [i,{top,lines,notes,leg}] of rows.entries()){
  const tint=leg.stops?color(leg):'#978974'
  fill(190,top-10,8,(rows[i+1]?.top||last)-top,tint)
  dot(194,top-12,18,tint);dot(194,top-12,9,paper)
  line(clock(leg.start),54,top,37)
  lines.forEach((s,j)=>line(s,240,top+j*46,37,ink,true,'left',sans,780))
  notes.forEach((s,j)=>line(s,240,top+lines.length*46+j*41,32,muted,false,'left',sans,780))
 }
 dot(194,last-10,18,main)
 line(clock(t.arrive),54,last,37,main)
 line('Arrival · deadline '+clock(t.deadline),240,last,38,main)
 if(extra.length){
  fill(54,y,972,bottom-y-26,'#f2eee0')
  line('If you miss the first ride',94,y+53,40,green,true,'left',serif)
  extra.forEach((s,j)=>line(s,94,y+102+j*42,34,ink,false,'left',sans,890))
 }
 line(limit||'Check the timetable again before leaving.',54,bottom+44,32,main)
 line('Offline estimate only. Confirm service and tickets.',54,bottom+102,33,muted,false)
 return canvas
}
