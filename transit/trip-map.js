// Draw only data from the two offline networks. All labels are SVG text nodes.
function createTripMap({engine,graph,feed,by,clock,color,rideName}){
 const network=[]
 for(const [,seq] of graph.lines)network.push(seq.map(([p])=>'m:'+graph.places[p]))
 for(const [,,seq] of feed.trips)network.push(seq.map(([k])=>'r:'+k))
 const svgNode=(tag,attrs,content)=>{
  const n=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v)
  if(content!==undefined)n.textContent=content
  return n
 }
 const name=key=>engine.places.get(key).name
 let trip,active=-1
 function paint(){
  const focused=trip.rides[active]
  const legs=focused?[focused]:trip.legs
  const path=l=>l.stops||[l.from,l.to]
  const ids=legs.flatMap(path),coords=ids.map(k=>engine.places.get(k))
  const xs=coords.map(p=>p.lon*.88),ys=coords.map(p=>-p.lat)
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
  const scale=Math.min(398/Math.max(.005,x1-x0),254/Math.max(.005,y1-y0))
  const position=k=>{
   const p=engine.places.get(k)
   return [Math.round(260+(p.lon*.88-(x0+x1)/2)*scale),Math.round(156+(-p.lat-(y0+y1)/2)*scale)]
  }
  const root=svgNode('svg',{viewBox:'0 0 520 312',role:'img','aria-label':'Schematic journey from '+name(ids[0])+' to '+name(ids.at(-1))})
  const layer=(tag,attrs,text)=>{const n=svgNode(tag,attrs,text);root.append(n);return n}
  function draw(keys,stroke,width,extra={}){
   const points=keys.map(k=>position(k).join(',')).join(' ')
   return layer('polyline',{points,fill:'none',stroke,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round',...extra})
  }
  for(const line of network){
   if(!line.some(k=>{const [x,y]=position(k);return x>=-40&&y>=-40&&x<=560&&y<=352}))continue
   draw(line,'#d9d4c4',1.5)
  }
  for(const l of legs)draw(path(l),'#fffdf5',10)
  for(const l of legs){
   if(l.stops){
    draw(l.stops,color(l),6)
    for(const id of l.stops.slice(1,-1)){
     const [cx,cy]=position(id)
     const node=layer('circle',{cx,cy,r:2.8,fill:'#fffefa',stroke:color(l),'stroke-width':1.6})
     node.append(svgNode('title',{},name(id)))
    }
   }else if(l.from!==l.to)draw(path(l),'#554f43',3.6,{'stroke-dasharray':'3 6'})
  }
  // Label the endpoints first, then fit transfer labels around them.
  const compact=by('routePlot').clientWidth<415
  const anchors=focused?[[focused.from,focused.start],[focused.to,focused.end]]:
   [[trip.from,trip.depart],[trip.to,trip.arrive],...trip.rides.slice(1).map(l=>[l.from,l.start])]
  const placed=[],seen=new Set()
  for(const [i,[id,t]] of anchors.entries()){
   if(seen.has(id))continue
   seen.add(id)
   const [x,y]=position(id)
   const terminal=i<2
   layer('circle',{cx:x,cy:y,r:terminal?9:7,fill:terminal?'#173f39':'#fffdf7',stroke:terminal?'#fffdf7':'#282621','stroke-width':3})
   if(terminal)layer('circle',{cx:x,cy:y,r:3,fill:'white'})
   const title=name(id)
   const maxChars=compact?19:23
   const text=title.length>maxChars?title.slice(0,maxChars-1)+'…':title
   const w=16+text.length*(compact?10.1:8.3),h=compact?47:39
   const candidates=[]
   for(const dy of [0,-34,34,-62,62,-96,96]){
    for(const side of [x>260?-1:1,x>260?1:-1]){
     const a=Math.round(x+(side===1?24:-24-w)),b=Math.round(Math.min(308-h,Math.max(4,y+dy-h/2)))
     if(a<3||a+w>517||placed.some(z=>a<z.a+z.w+5&&a+w+5>z.a&&b<z.b+h+5&&b+h+5>z.b))continue
     const overlap=ids.some(k=>{const [u,v]=position(k);return u>=a-4&&u<=a+w+4&&v>=b-3&&v<=b+h+3})
     candidates.push({a,b,w,side,score:Math.abs(dy)+(overlap?160:0)})
    }
   }
   if(!candidates.length)continue
   const c=candidates.sort((a,b)=>a.score-b.score)[0]
   placed.push(c)
   const {a,b,side}=c
   layer('path',{d:'M'+(x+side*9)+' '+y+' L'+(side===1?a:a+w)+' '+(b+19),fill:'none',stroke:'#665c4f','stroke-width':1.2})
   const txtX=side===1?a+5:a+w-5,align=side===1?'start':'end'
   const txt={'text-anchor':align,'font-weight':700,'paint-order':'stroke',stroke:'#f8f6ed','stroke-width':5,'stroke-linejoin':'round',x:txtX}
   layer('text',{...txt,y:b+(compact?19:15),'font-size':compact?19:15,fill:'#28221b'},text)
   layer('text',{...txt,y:b+(compact?40:32),'font-size':compact?17:13,fill:terminal?'#8d3222':'#355950'},clock(t))
  }
  layer('path',{d:'M493 37l6-17 6 17-6-4z',fill:'#676057'})
  layer('text',{x:499,y:15,'text-anchor':'middle','font-size':12,fill:'#4b4238'},'N')
  by('routePlot').replaceChildren(root)
  by('mapTitle').textContent=focused?rideName(focused)+' · '+(focused.stops.length-1)+(focused.stops.length===2?' stop':' stops'):'Route overview'
  by('wholeRoute').hidden=!focused
  by('mapCaption').textContent=focused?name(focused.from)+' → '+name(focused.to):'Select a line to zoom in · Schematic route'
  for(const [i,b] of [...by('routeKey').children].entries())b.setAttribute('aria-pressed',String(i===active))
  for(const btn of by('commuteSteps').querySelectorAll('[data-ride]'))btn.setAttribute('aria-pressed',String(+btn.dataset.ride===active))
 }
 function focus(i){active=i===active?-1:i;paint()}
 by('wholeRoute').onclick=()=>focus(-1)
 function update(value){
  trip=value;active=-1
  by('routeKey').replaceChildren(...trip.rides.map((l,i)=>{
   const btn=document.createElement('button')
   btn.style.setProperty('--lineColor',color(l))
   btn.textContent=rideName(l)
   btn.setAttribute('aria-label',rideName(l)+' from '+name(l.from)+' to '+name(l.to))
   btn.onclick=()=>focus(i)
   return btn
  }))
  paint()
 }
 return {update,focus}
}
