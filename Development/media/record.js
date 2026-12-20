const clipClock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
const clipTime=ms=>clipClock(Math.max(1,Math.ceil(ms/1000)))
const clipModes=['send','voice','video'],clipLabels=['Сообщение','Голосовое','Видеокружок']
const clipIcon=(name,secondary=false)=>'<img draggable="false" alt="" src="'+approved[name+(secondary?'-secondary':'')]+'">'
const shape=path=>'<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="'+path+'"/></svg>'
const startShape=shape('M6 3L21 12L6 21Z'),pauseShape=shape('M5 4H10V20H5ZM14 4H19V20H14Z')
const binShape='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M10 10V17M14 10V17"/></svg>'
const flipShape='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12A9 9 0 0 1 19 6L21 8M21 3V8H16M21 12A9 9 0 0 1 5 18L3 16M3 21V16H8"/></svg>'
const clipLimit=kind=>kind==='video'?60000:300000
let recorderUI=null,closeFan=()=>false
function bindVoice(btn,input){
 const form=btn.closest('form'),fan=document.createElement('div')
 fan.className='modeFan';fan.hidden=true
 fan.innerHTML=[1,2].map(n=>'<button type="button" aria-label="'+clipLabels[n]+'" data-mode="'+clipModes[n]+'">'+clipIcon(clipModes[n],true)+'</button>').join('')
 btn.innerHTML=clipIcon('send')
 btn.setAttribute('aria-expanded','false')
 btn.setAttribute('aria-label','Отправить текст. Удерживайте для записи')
 btn.parentElement.append(fan)
 let timer,held=false,over=null
 function toggle(open){
  clearTimeout(timer);fan.hidden=!open;btn.setAttribute('aria-expanded',String(open))
  over=null;for(const b of fan.children)b.classList.remove('hot')
 }
 closeFan=()=>{if(fan.hidden)return false;toggle(false);return true}
 const choose=mode=>{toggle(false);input.blur();if(!$('#tray').hidden)$('#stickers').click();setupRecord(mode,form)}
 for(const b of fan.children)b.onclick=()=>choose(b.dataset.mode)
 btn.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  held=false;btn.setPointerCapture(e.pointerId)
  timer=setTimeout(()=>{if(btn.isConnected){held=true;toggle(true)}},500)
 }
 btn.onpointermove=e=>{
  if(!held||!btn.hasPointerCapture(e.pointerId))return
  over=null
  for(const b of fan.children){
   const r=b.getBoundingClientRect(),hit=Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)<34
   b.classList.toggle('hot',hit);if(hit)over=b
  }
 }
 btn.onpointerup=()=>{clearTimeout(timer);if(over)choose(over.dataset.mode)}
 btn.onpointercancel=()=>toggle(false)
 btn.oncontextmenu=e=>e.preventDefault()
 btn.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();toggle(true);fan.firstChild.focus()}}
 btn.onclick=e=>{
  if(held||!fan.hidden||!input.value.trim()){e.preventDefault();if(!held)toggle(fan.hidden);held=false}
 }
 input.addEventListener('focus',()=>toggle(false))
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#send,.modeFan'))closeFan()},true)
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeFan()})
function setupRecord(mode,form){
 if(recorderUI||active<0)return
 nowPlaying?.pause()
 const video=mode==='video',kind=video?'video':'audio',limit=clipLimit(kind),dest=state[active].id
 const id=crypto.randomUUID(),wrap=document.createElement('div')
 let vars=[],phase='ready',raw,source,rec,frame,clock,deadline,ctx2,elapsed=0,since,blob,poster,local,done=false,facing='user',cam,canvas,analyser,level,stopping=false
 const bar=document.createElement('div')
 bar.className='recBar'
 const fishBars=Array.from({length:17},(_,i)=>'<i style="height:'+(5+34*Math.sin(Math.PI*i/16))+'px"></i>').join('')
 bar.innerHTML='<button class="trashClip" aria-label="Отменить запись">'+binShape+'</button><div class="recPill">'+(video?'<button class="flipCam" aria-label="Сменить камеру">'+flipShape+'</button>':'')+'<span class="recTime">0:00</span>'+(video?'':'<span class="voiceMeter">'+fishBars+'<b></b></span>')+'<button class="recToggle" aria-label="Начать запись"></button></div><button class="postClip" aria-label="Отправить запись" disabled>'+clipIcon(mode,true)+'</button>'
 wrap.className='clipRecorder '+kind
 wrap.innerHTML='<div class="clipNote" role="status"></div>'+(video?'<div class="roundPreview"><video autoplay muted playsinline></video></div>':'')
 wrap.append(bar);form.hidden=true;bottom.append(wrap)
 const sel=q=>wrap.querySelector(q),toggle=sel('.recToggle'),send=sel('.postClip'),cancel=sel('.trashClip'),note=sel('.clipNote'),preview=sel('video'),flip=sel('.flipCam')
 const dots=wrap.querySelectorAll('.voiceMeter i')
 const time=()=>Math.min(limit,elapsed+(phase==='recording'?performance.now()-since:0))
 function release(){
  clearTimeout(deadline);clearInterval(clock);cancelAnimationFrame(frame)
  for(const s of [source,raw,cam])s?.getTracks().forEach(t=>t.stop())
  if(ctx2){ctx2.close().catch(()=>{});ctx2=null}
  if(local)URL.revokeObjectURL(local)
 }
 function exit(){
  if(done)return
  done=true
  if(rec&&rec.state!=='inactive')rec.stop()
  release();wrap.remove();form.hidden=false;recorderUI=null;dock()
 }
 recorderUI={exit,hide:()=>{if(phase==='recording')pause();if(phase==='paused'||phase==='switching')finish(false)}}
 cancel.onclick=()=>{if(phase!=='upload')exit()}
 function display(){
  const running=phase==='recording',paused=phase==='paused'
  wrap.dataset.phase=phase
  if(paused){const check=document.createElement('button');check.textContent='Проверить запись';check.className='reviewClip';check.onclick=()=>finish(false);note.replaceChildren(check)}
  toggle.innerHTML=running?pauseShape:phase==='review'?startShape:'<span class="recRed"></span>'
  toggle.setAttribute('aria-label',running?'Приостановить':paused?'Продолжить запись':phase==='review'?'Прослушать запись':'Начать запись')
  toggle.disabled=!['recording','ready','paused','review'].includes(phase)
  send.disabled=!['recording','paused','review'].includes(phase)
  send.innerHTML=clipIcon(mode,send.disabled)
  if(flip)flip.disabled=!(running||paused||phase==='ready')
  cancel.disabled=phase==='upload'
  if(!paused)note.textContent=({ready:'Нажмите красную кнопку для записи · до '+clipClock(limit/1000),waiting:'Подключение…',paused:'Пауза',upload:'Отправляем…',review:'Запись готова · проверьте перед отправкой',switching:'Смена камеры…'})[phase]||''
 }
 display()
 function pause(){
  if(phase!=='recording')return
  clearTimeout(deadline);elapsed=time();phase='paused';rec.pause();display()
 }
 async function camera(){
  const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}},audio:false})
  if(done){s.getTracks().forEach(t=>t.stop());return}
  cam=s;preview.muted=true;preview.srcObject=s;await preview.play()
 }
 function paint(){
  if(done||stopping)return
  if(video&&preview.readyState>=2){
   const w=preview.videoWidth,h=preview.videoHeight,a=Math.min(w,h)
   if(a)canvas.getContext('2d').drawImage(preview,(w-a)/2,(h-a)/2,a,a,0,0,384,384)
  }
  if(!video&&phase==='recording'&&analyser&&!reduced.matches){
   analyser.getByteFrequencyData(level)
   dots.forEach((b,i)=>b.style.transform='scaleY('+(.21+level[i+1]/295)+')')
  }
  frame=requestAnimationFrame(paint)
 }
 if(flip)flip.onclick=async()=>{
  facing=facing==='user'?'environment':'user'
  if(phase==='ready'){note.textContent=facing==='user'?'Фронтальная камера':'Основная камера';return}
  const resume=phase==='recording';pause();phase='switching';display()
  cam?.getTracks().forEach(t=>t.stop())
  try{await camera()}catch{facing=facing==='user'?'environment':'user';try{await camera()}catch{finish(false);return}}
  if(done||stopping)return
  phase='paused';if(resume)resumeRec();else display()
 }
 function resumeRec(){since=performance.now();rec.resume();deadline=setTimeout(()=>finish(false),limit-elapsed);phase='recording';display()}
 async function start(){
  phase='waiting';display()
  try{
   if(!window.MediaRecorder||!navigator.mediaDevices)throw Error()
   const formats=video?['video/webm;codecs=vp8,opus','video/webm','video/mp4']:['audio/webm;codecs=opus','audio/webm','audio/mp4']
   const mimeType=formats.find(x=>MediaRecorder.isTypeSupported(x))
   if(!mimeType)throw Error()
   raw=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false})
   if(done){release();return}
   source=new MediaStream(raw.getAudioTracks())
   if(video){
    await camera();if(done)return
    canvas=document.createElement('canvas');canvas.width=canvas.height=384
    source.addTrack(canvas.captureStream(24).getVideoTracks()[0])
   }else if(window.AudioContext){
    ctx2=new AudioContext();analyser=ctx2.createAnalyser();analyser.fftSize=256;level=new Uint8Array(analyser.frequencyBinCount)
    ctx2.createMediaStreamSource(raw).connect(analyser)
   }
   rec=new MediaRecorder(source,{mimeType,audioBitsPerSecond:48000,...(video?{videoBitsPerSecond:750000}:{})})
   rec.ondataavailable=e=>{if(e.data.size)vars.push(e.data)}
   rec.onerror=()=>{if(!done){exit();hint('Не удалось записать сообщение')}}
   rec.onstop=async()=>{
    if(done)return
    blob=new Blob(vars,{type:mimeType});vars=[]
    if(video){poster=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.52));if(poster?.size>65536)poster=null}
    if(done)return
    if(blob.size<100){exit();hint('Слишком короткая запись');return}
    local=URL.createObjectURL(blob)
    if(video){preview.srcObject=null;preview.autoplay=false;preview.muted=false;preview.src=local}
    else{const a=new Audio(local);a.style.display='none';wrap.append(a)}
    phase='review';display()
    if(autoSend)upload()
   }
   raw.getAudioTracks()[0].onended=()=>finish(false)
   if(done||document.hidden){exit();return}
   phase='recording';since=performance.now();display();paint();rec.start(500);deadline=setTimeout(()=>finish(false),limit)
   clock=setInterval(()=>{
    if(done||stopping)return
    const n=time()
    sel('.recTime').textContent=clipClock(n/1000)
    if(video)sel('.roundPreview').style.setProperty('--pos',(n/limit*360)+'deg')
    if(n>=limit)finish(false)
   },80)
  }catch(err){console.error(err);if(done)return;release();exit();hint(video?'Проверьте доступ к камере и микрофону':'Проверьте доступ к микрофону')}
 }
 let autoSend=false
 function finish(sendNow){
  if(done||stopping||!rec||rec.state==='inactive')return
  elapsed=Math.max(1,Math.round(time()))
  autoSend=sendNow&&elapsed<limit;stopping=true;phase='finishing';display()
  sel('.recTime').textContent=clipTime(elapsed)
  rec.stop();release()
 }
 toggle.onclick=()=>{
  if(phase==='ready')start()
  else if(phase==='recording')pause()
  else if(phase==='paused')resumeRec()
  else if(phase==='review'){
   const el=sel('audio,video')
   el.onpause=()=>toggle.innerHTML=startShape
   el.onplay=()=>toggle.innerHTML=pauseShape
   if(el.paused)el.play().catch(()=>hint('Не удалось воспроизвести запись'));else el.pause()
  }
 }
 async function upload(){
  if(done||phase!=='review')return
  sel('audio,video')?.pause()
  phase='upload';display()
  const header=['put',id,dest,kind,blob.type.includes('mp4')?'mp4':'webm',elapsed,poster?.size||0].join(':')
  try{
   const r=await mediaFetch(header,poster?new Blob([poster,blob]):blob)
   if(!(await r.json()).id)throw Error('Не получено подтверждение')
   if(!done){exit();bubblePop();if(!live)sync();box.scrollTop=box.scrollHeight}
  }catch(e){if(!done){phase='review';display();note.textContent=e.name==='Error'?e.message:'Сбой сети. Повторите отправку.'}}
 }
 send.onclick=()=>{if(phase==='review')upload();else finish(true)}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){recorderUI?.hide();nowPlaying?.pause()}})
window.addEventListener('pagehide',()=>{recorderUI?.exit();stopMedia()})



