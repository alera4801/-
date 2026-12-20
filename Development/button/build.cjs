const fs=require('fs')
for(const path of ['web/rooms.js','assets/rooms.js','AndroidManifest.xml','build.ps1']){
 const base=path.startsWith('web')?'../':'../android/'
 let s=fs.readFileSync(base+'smooth/'+path,'utf8')
 function sub(x,y){if(!s.includes(x))throw Error(x);s=s.replace(x,()=>y)}
 if(path.endsWith('rooms.js')){
 sub("a.value='';launch(sendBtn)","a.value='';sendBtn.classList.add('emptySend');launch(sendBtn)")
 sub("btn.innerHTML=clipIcon('send')",`const syncSend=()=>btn.classList.toggle('emptySend',!input.value.trim())
 syncSend()
 input.addEventListener('input',syncSend)
`)
 sub("$('#send').disabled=false","$('#send').classList.remove('emptySend')")
 sub("if(held||!fan.hidden||!input.value.trim()){e.preventDefault();if(!held)toggle(fan.hidden);held=false}",`if(held){e.preventDefault();held=false;return}
  if(!fan.hidden){e.preventDefault();toggle(false);input.focus();return}
  if(!input.value.trim())e.preventDefault()`)
 sub("btn.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();toggle(true);fan.firstChild.focus()}}",`btn.onkeydown=e=>{
  if(e.key!==' '&&e.key!=='Enter')return
  e.preventDefault()
  if(e.repeat)return
  held=false
  timer=setTimeout(()=>{if(document.activeElement===btn){held=true;toggle(true)}},500)
 }
 btn.onkeyup=e=>{
  if(e.key!==' '&&e.key!=='Enter')return
  e.preventDefault();clearTimeout(timer)
  if(held){held=false;fan.firstChild.focus()}else btn.click()
 }`)
 sub('aria-haspopup="dialog"><svg width="30"', 'aria-expanded="false"><svg width="30"')
 sub('#send{touch-action:none;', '#send.emptySend[aria-expanded=false]{background:#193946;color:#83b8bf;box-shadow:inset 0 0 0 1px #29505a;cursor:default}#send svg{pointer-events:none}#send{touch-action:none;')
 }else s=s.replace('versionCode="22"','versionCode="23"').replaceAll('0.13-smooth','0.13-button')
 fs.writeFileSync(base+'button/'+path,s)
}

