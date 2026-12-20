// Offline acceptance checks on the fictional data, independent of today's date.
;(()=>{
 try{
  const $=id=>document.getElementById(id)
  function check(ok,feature){if(!ok)throw Error(feature)}
  function fit(){check(document.documentElement.scrollWidth<=innerWidth,'horizontal overflow')}
  function slider(n){$('delaySlider').value=n;$('delaySlider').dispatchEvent(new Event('change',{bubbles:true}))}
  check($('commuteDate').value==='2026-12-21'&&$('departTime').textContent==='07:00'&&$('arriveTime').textContent==='09:48','initial run')
  check(document.querySelector('a[download="FogSense-Metro-ODbL.json"]').href.startsWith('blob:'),'offline data')
  fit();slider(17);check($('arriveTime').textContent==='09:50','last start')
  slider(18);check($('departTime').textContent==='06:42'&&$('firstMove').textContent.includes('F101'),'earlier start')
  $('sampleDay').click()
  check($('delaySlider').value==='15'&&$('firstMove').textContent.includes('F102'),'reset')
  $('runDelayTest').click();fit()
  const options=$('delayOutput').querySelectorAll('button')
  check(options.length===7&&$('delayOutput').textContent.includes('Calculated on this device'),'local check')
  options[6].click()
  check($('arriveTime').textContent==='09:46','scenario link')
  $('fogTab').click()
  for(const [i,gap,backup] of [[0,'30 min spare','F202'],[1,'5 min short','F202'],[2,'15 min short','F203'],[3,'20 min spare','F202']]){
   $('steps').children[i].click()
   check($('gap').textContent===gap&&$('backups').firstChild.textContent.includes(backup),'replay step '+i)
   if(i===2)check($('metroCompare').textContent.includes('11:05, 30 min later'),'comparison')
   fit()
  }
  $('myRail').click();check($('onlineRail').hidden,'no private watch')
  check(!fetchCount,'unexpected request')
  dump('FogSense UI passed at '+innerWidth+'px\n')
 }catch(e){dump('FogSense UI error '+e.message+'\n')}
})()
