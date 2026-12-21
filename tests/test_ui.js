// Injected into a copy of the app only by test_ui.py.
;(async()=>{
'use strict'
try{
 const el=id=>document.getElementById(id)
 const click=id=>el(id).click()
 const step=i=>el('steps').children[i].click()
 const set=(id,value,event='input')=>{
  el(id).value=value
  el(id).dispatchEvent(new Event(event,{bubbles:true}))
 }
 const check=(name,passed)=>{if(!passed)throw Error(name)}
 const has=(id,str)=>el(id).textContent.includes(str)
 const noScroll=()=>document.documentElement.scrollWidth<=window.innerWidth
 check('layout',noScroll())
 check('planner first',!el('commute').hidden&&el('fog').hidden&&has('commuteTitle','Sonipat → IIIT Delhi'))
 check('fixed example date',el('commuteDate').value==='2026-12-21'&&has('departTime','07:00')&&has('arriveTime','09:48'))
 check('first route',has('firstMove','F102')&&el('routeKey').children.length===3&&has('commuteSteps','Violet Line'))
 check('walking directions',el('commuteSteps').querySelectorAll('a[href*="travelmode=walking"]').length===2)
 check('no form gaps',el('commuteDate').getBoundingClientRect().top===el('commuteEnd').getBoundingClientRect().top)
 el('routeKey').children[1].click()
 check('map focus',has('mapTitle','Yellow Line')&&!el('wholeRoute').hidden&&noScroll())
 click('wholeRoute')
 check('whole route',has('mapTitle','Route overview')&&el('wholeRoute').hidden)
 set('commuteDate','2026-12-19','change')
 check('weekend',has('arriveTime','09:49'))
 click('sampleDay')
 check('weekday',has('arriveTime','09:48')&&has('limitValue','+17 min'))
 click('runDelayTest')
 check('offline scenarios',has('delayOutput','Calculated on this device')&&el('delayOutput').querySelectorAll('button').length===7&&noScroll())
 el('delayOutput').querySelectorAll('button')[6].click()
 check('scenario link',el('delaySlider').value==='30'&&has('departTime','06:42'))
 set('delaySlider','17','change')
 check('delay fits',has('departTime','07:00')&&has('arriveTime','09:50'))
 set('delaySlider','18','change')
 check('delay cutoff',has('departTime','06:42')&&has('firstMove','F101')&&noScroll())
 el('delayChoices').children[1].click()
 click('showLater')
 check('missed departure',has('firstMove','F103')&&has('arrivalMargin','12 min late')&&noScroll())
 click('showLater')
 el('excludeOptions').firstChild.click()
 check('excluded',has('avoidedTrain','F102')&&has('firstMove','F101')&&!el('avoidNotice').hidden)
 click('restoreService')
 check('restored',has('firstMove','F102')&&el('avoidNotice').hidden)
 click('tryPace')
 check('walk pace',el('commutePace').value==='50'&&has('departTime','06:42'))
 click('saveCommute');click('savedMenu');click('tuneTrip')
 check('saved',has('saveCount','(1)')&&has('savedList','Sonipat')&&noScroll())
 click('flipJourney');check('reverse',has('commuteTitle','IIIT Delhi → Sonipat'))
 set('commutePace','70','change')
 el('savedList').querySelector('button').click()
 check('loaded trip',has('commuteTitle','Sonipat → IIIT Delhi')&&el('commutePace').value==='50'&&
  el('delaySlider').value==='0'&&el('commuteDate').value==='2026-12-21')
 click('savedMenu');el('savedList').querySelector('button:last-child').click()
 check('forget saved',!localStorage.getItem('fogsense.commute.v1'))
 click('savedMenu');click('tuneTrip')
 set('departPlace','nonexistent')
 check('no matches',el('journeyResult').hidden&&has('departOptions','No match')&&noScroll())
 set('departPlace','Noida 62')
 check('sector shortcut',has('departOptions','Noida Sector 62'))
 set('departPlace','IIITD')
 check('campus shortcut',has('departOptions','IIIT Delhi'))
 set('departPlace','vaish')
 const press=(id,key)=>el(id).dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
 press('departPlace','ArrowDown');press('departPlace','Enter')
 check('picker keyboard',has('commuteTitle','Vaishali')&&el('scenarioBox').hidden&&noScroll())
 set('departPlace','SNP');press('departPlace','Enter')
 check('station code',has('commuteTitle','Sonipat'))
 set('commuteDate','2026-12-17','change')
 check('yesterday',has('commuteNotice','passed')&&el('journeyResult').hidden)
 set('commuteDate','2026-12-18','change')
 check('past departures',el('departTime').textContent>'08:35'&&has('journeyType','Sample · earliest'))
 set('commuteDate','2026-12-28','change')
 check('forecast horizon',el('commuteWeather').disabled)
 set('commutePace','70','change');set('commuteDate','2026-12-21','change')
 el('delayChoices').children[1].click()
 let fileName=''
 const originalLink=HTMLAnchorElement.prototype.click
 HTMLAnchorElement.prototype.click=function(){fileName=this.download}
 const labels=[],textDraw=CanvasRenderingContext2D.prototype.fillText
 CanvasRenderingContext2D.prototype.fillText=function(text,...args){labels.push(text);return textDraw.call(this,text,...args)}
 click('saveSnapshot')
 CanvasRenderingContext2D.prototype.fillText=textDraw
 check('image snapshot',fileName==='FogSense-plan-2026-12-21.png'&&labels.includes('07:00')&&labels.includes('09:48')&&
  labels.some(s=>s.includes('F103'))&&labels.some(s=>s.includes('17 min')))
 click('remindCommute')
 HTMLAnchorElement.prototype.click=originalLink
 check('calendar',fileName==='FogSense-2026-12-21.ics'&&has('commuteAction','Import')&&noScroll())
 click('fogTab')
 check('no simulated reminders',el('railReminder').hidden)
 for(const [i,[level,brief,train]] of [['room','30 min spare','F202'],['tight','5 min short','F202'],
   ['miss','15 min short','F203'],['room','20 min spare','F202']].entries()){
  step(i)
  check('risk '+i,el('nrAlert').classList.contains(level)&&has('gap',brief)&&el('backups').firstChild.textContent.includes(train))
  check('width '+i,noScroll())
 }
 step(2);set('nrDelay',120);set('age',0);click('report')
 check('last same-day backup',has('stressTrain','F205')&&el('backups').firstChild.textContent.includes('F205'))
 step(2);el('metroDetails').open=true
 check('Metro',has('metroCompare','11:05')&&has('metroSteps','Red Line'))
 set('walkPace','50','change');check('walking pace',!has('metroCompare','11:05'))
 click('playTrip');check('play',has('playTrip','Pause'))
 check('history reset',el('history').children.length===1&&has('history','08:20'))
 click('playTrip');check('pause',!has('playTrip','Pause'))
 set('age',25);click('report');check('stale',el('nrAlert').classList.contains('stale'))
 set('walkMin',23);click('report');check('bad walk',has('saved','longest'))
 set('walkMin',5);click('cancel');click('report');check('cancel',has('gap','Cancelled'))
 click('myRail');set('boardDate','2026-12-18','change')
 set('nrFirst','F102-430','change');set('nrSecond','F201-560','change')
 set('nrDelay',45);set('age',2);click('report')
 check('manual delay',has('gap','15 min short'))
 let png=false
 const lines=[],draw=CanvasRenderingContext2D.prototype.fillText
 CanvasRenderingContext2D.prototype.fillText=function(...args){lines.push(args[0]);return draw.apply(this,args)}
 HTMLAnchorElement.prototype.click=function(){png=this.href.startsWith('data:image/png;base64,')&&this.download==='FogSense-2026-12-18.png'}
 click('pass')
 check('offline PNG',png&&lines.includes('Your update · 2026-12-18 08:33 IST')&&lines.includes('#F203'))
 let reminder=false
 HTMLAnchorElement.prototype.click=function(){reminder=this.href.startsWith('blob:')&&this.download==='FogSense-check-2026-12-18.ics'}
 click('saveCheck')
 check('calendar',!el('railReminder').hidden&&reminder&&has('checkNote','#F201'))
 click('cancel');click('report')
 check('no cancelled reminders',el('railReminder').hidden)
 click('rememberTrip');check('save',!el('restoreTrip').hidden)
 set('nrTo','sahibabad','change');click('restoreTrip')
 check('restore',el('nrTo').value==='ghaziabad'&&el('nrSecond').value==='F201-560'&&el('nrDelay').value==='0')
 click('forgetTrip');check('forget',el('restoreTrip').hidden)
 set('boardDate','','change');check('empty',!el('nrEmpty').hidden)
 click('tripTab');check('road',has('headline','07:45')&&noScroll())
 check('traffic scenarios',has('trafficTitle','07:45')&&has('trafficOptions','5 min late'))
 el('matrix').querySelector('[data-time="420"]').click()
 check('road change',has('track','440 m'));click('delay');set('buffer','60')
 check('no time',has('msg','No departure'));set('buffer','10');click('railMode')
 check('Metro times',has('railInfo','08:50')&&noScroll())
 click('photoTab');check('photo',noScroll())
 const haze=el('control').querySelector('input')
 haze.value=85;haze.dispatchEvent(new Event('input',{bubbles:true}))
 click('toggleLoss')
 check('independent contrast map',has('amount','85%')&&!el('lossMap').hidden&&el('finderPanel').hidden&&has('lossStats','patches'))
 const modes=el('camera').querySelectorAll('nav button')
 modes[2].click();check('single photo mode',!el('single').hidden&&el('camera').querySelector('section').hidden)
 modes[0].click();check('compare mode',!el('camera').querySelector('section').hidden&&el('finderPanel').hidden)
 click('fogTab');click('sampleRail')
 check('reset',has('gap','5 min short'))
 click('findRailTrips');set('findDate','2026-12-19')
 set('findTo','DLI')
 check('through train',has('foundTrips','F101')&&has('foundTrips','08:12'))
 set('findTo','GZB')
 check('automatic change',has('foundTrips','F102')&&has('foundTrips','F201'))
 el('foundTrips').querySelector('.routeToggle').click()
 check('route map',el('foundTrips').querySelector('svg')&&has('foundTrips','Old Delhi')&&noScroll())
 click('swapRail');check('return trip',has('foundHeading','Ghaziabad → Sonipat'));click('swapRail')
 set('findFrom','SNP');set('findTo','GZB');set('findStart','07:00')
 check('station codes',has('foundHeading','Sonipat → Ghaziabad'))
 set('findEnd','08:30')
 check('deadline',has('foundHeading','No trains'))
 click('resetRail');set('findOrder','direct');check('direct only',!has('foundTrips','Change at'))
 set('findOrder','all')
 el('cushion').querySelector('[data-extra="30"]').click()
 check('allowance',has('finderHint','50 min')&&has('foundTrips','F202'))
 el('foundTrips').querySelector('button.dark').click()
 check('planned connection',el('nrFirst').value==='F102-430'&&el('nrSecond').value==='F202-570'&&el('boardDate').value==='2026-12-19')
 set('nrDelay',45);set('age',2);click('report')
 check('interactive stress',has('stressTrain','F203')&&has('stressInfo','55 min'))
 set('stressDelay',56)
 check('trial leaves report unchanged',has('stressTrain','F204')&&el('nrDelay').value==='45'&&has('gap','5 min short'))
 click('stressReset')
 click('findRailTrips');set('findTo','SNP')
 check('same station',has('foundHeading','different'))
 click('myRail')
 check('resume',el('nrDelay').value==='45'&&has('stressTrain','F203'))
 el('backups').querySelector('button').click()
 check('adopt backup',el('nrSecond').value==='F203-590'&&has('gap','15 min spare')&&has('signalTag','2 min ago'))
 click('undoChange')
 check('undo',el('nrSecond').value==='F202-570'&&has('gap','5 min short')&&el('changeNotice').hidden)
 click('sampleRail')
 check('no requests',fetchCount===0)
 click('planTab')
 let forecastURL
 const readings={hourly_units:{visibility:'m'},hourly:{
  time:[7,8,9,10].map(h=>'2026-12-21T'+String(h).padStart(2,'0')+':00'),visibility:[500,850,900,1100]}}
 window.fetch=async address=>{
  forecastURL=new URL(address)
  return {ok:true,json:async()=>[readings,readings,{},readings]}
 }
 await el('commuteWeather').onclick()
 check('outdoor points',forecastURL.searchParams.get('latitude').split(',').length===4&&!forecastURL.href.includes('F102'))
 check('outdoor estimates',has('walkReadings','500 m')&&has('walkReadings','Unavailable')&&noScroll())
 const pending=el('commuteWeather').onclick()
 click('flipJourney');await pending
 check('old forecast discarded',el('walkReadings').children.length===0)
 window.fetch=async()=>{throw Error('offline')}
 await el('commuteWeather').onclick()
 check('commute offline',has('weatherPrompt','unavailable')&&!el('journeyResult').hidden)
 click('fogTab')
 click('findRailTrips');set('findTo','DLI');set('findStart','06:30')
 el('foundTrips').querySelector('.resultMain>button').click()
 const weather=el('foundTrips').querySelector('.routeForecast button')
 let url
 window.fetch=async address=>{
  url=new URL(address)
  const point={hourly_units:{visibility:'m'},hourly:{time:[6,7,8,9].map(h=>'2026-12-19T'+String(h).padStart(2,'0')+':00'),visibility:[100,700,1000,1600]}}
  return {ok:true,json:async()=>[point,point]}
 }
 await weather.onclick()
 check('weather query',url.hostname==='api.open-meteo.com'&&url.searchParams.get('latitude').split(',').length===2&&!url.href.includes('F101'))
 check('weather display',has('foundTrips','620 m')&&has('foundTrips','1,120 m')&&noScroll())
 window.fetch=async()=>{throw Error('offline')}
 await weather.onclick()
 check('weather failure',has('foundTrips','Weather unavailable')&&!has('foundTrips','620 m')&&has('foundTrips','F101'))
 click('photoTab');modes[2].click()
 const upload=el('roadfile')
 // Exercise the upload and clear paths with a dark frame, without touching user files.
 const frame=document.createElement('canvas')
 frame.width=256;frame.height=128
 frame.getContext('2d').fillRect(0,0,256,128)
 const file=new File([await new Promise(resolve=>frame.toBlob(resolve))],'dark.png',{type:'image/png'})
 const files=new DataTransfer()
 files.items.add(file);upload.files=files.files
 await upload.onchange()
 check('dark image',document.querySelector('#camera output').textContent.includes('Too dark'))
 click('removePhoto')
 check('remove photo',!upload.files.length&&el('removePhoto').hidden&&el('single').querySelector('canvas').hidden)
 dump('FogSense UI passed at '+window.innerWidth+'px\n')
}catch(e){dump('FogSense UI failed · '+e.message+'\n')}
})()
