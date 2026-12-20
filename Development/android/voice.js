function bindVoice(btn,input){
 let hold,x,y,blocked=false,armed=false
 const stop=()=>clearTimeout(hold)
 function choose(){
  stop();blocked=false
  panel('Формат сообщения','<button id="asText"><strong>Аа</strong> Текст</button><button id="asVoice"><img class="fishIcon" src="/fish.svg" alt=""> Голосовое</button>')
  $('#asText').onclick=()=>{sheet.close();input.focus()}
  $('#asVoice').onclick=voiceDraft
 }
 btn.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  blocked=false;armed=false;x=e.clientX;y=e.clientY;stop()
  btn.setPointerCapture(e.pointerId)
  hold=setTimeout(()=>{armed=true;btn.style.transform="scale(.90)"},520)
 }
 btn.onpointermove=e=>{if(Math.hypot(x-e.clientX,y-e.clientY)>14)stop()}
 btn.onpointercancel=()=>{stop();armed=false;btn.style.transform=""}
 btn.onpointerup=()=>{stop();btn.style.transform="";if(armed){armed=false;blocked=true;setTimeout(choose,50)}}
 btn.oncontextmenu=e=>{e.preventDefault();if(e.pointerType==="mouse"&&!sheet.open)choose()}
 btn.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();choose()}}
 btn.onclick=e=>{if(blocked||sheet.open){e.preventDefault();blocked=false;return}if(!input.value.trim()){e.preventDefault();choose()}}
}
function voiceDraft(){
 const note='<p class="voiceNote">Черновик только на этом устройстве. Отправка аудио пока недоступна. При закрытии запись удалится.</p>'
 let stream,rec,ctx,audio,url,tick,frame,closed=false,started
 const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
 function release(){
  clearInterval(tick);cancelAnimationFrame(frame)
  if(rec?.state==='recording')rec.stop()
  stream?.getTracks().forEach(t=>t.stop())
  audio?.pause();url=null
  ctx?.close().catch(()=>{});ctx=null
 }
 function finish(){closed=true;release();document.removeEventListener('visibilitychange',background)}
 function background(){if(document.hidden){if(rec?.state==='recording')rec.stop();audio?.pause()}}
 sheet.addEventListener('close',finish,{once:true})
 document.addEventListener('visibilitychange',background)
 async function record(){
  release();stream=null;rec=null;url=null;audio=null
  panel('Голосовое сообщение','<p role="status">Подключение микрофона…</p>'+note)
  try{
   stream=await navigator.mediaDevices.getUserMedia({audio:true})
   if(closed||!sheet.open||document.hidden){release();return}
   const chunks=[]
   rec=new MediaRecorder(stream)
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   rec.onstop=()=>{
    clearInterval(tick);stream.getTracks().forEach(t=>t.stop())
    if(closed)return
    if(!chunks.length){failed();return}
    const duration=Math.max(.1,(performance.now()-started)/1000)
    url=new Blob(chunks,{type:rec.mimeType})
    playDraft(duration)
   }
   rec.onerror=failed
   rec.start();started=performance.now()
   panel('Идёт запись','<div class="timeRec">0:00</div><button class="startRec" id="stopRec">Остановить</button>'+note)
   $('#stopRec').onclick=()=>{if(rec.state==='recording')rec.stop()}
   tick=setInterval(()=>{let d=(performance.now()-started)/1000;if($('.timeRec'))$('.timeRec').textContent=clock(d);if(d>=60&&rec.state==='recording')rec.stop()},150)
  }catch{failed()}
 }
 function failed(){
  release();if(closed)return
  panel('Голосовое сообщение','<p class="voiceNote">Нет доступа к микрофону или запись недоступна. Проверьте разрешения приложения.</p><button id="retryRec">Повторить</button>')
  $('#retryRec').onclick=record
 }
 function playDraft(duration){
  const fish='<svg viewBox="0 0 300 200" fill="#35dfdd" aria-hidden="true"><rect x="4" y="80" width="26" height="40" rx="13"/><rect x="40" y="60" width="28" height="80" rx="14"/><rect x="79" y="36" width="29" height="128" rx="14"/><rect x="120" y="8" width="30" height="184" rx="15"/><rect x="162" y="33" width="30" height="134" rx="15"/><path d="M213 91 L283 52 Q299 42 293 61 L281 94 Q279 100 281 106 L293 139 Q299 158 283 148 L213 109 Q198 100 213 91Z"/></svg>'
  panel('Голосовое сообщение','<div class="player"><button id="playRec" aria-label="Воспроизвести"></button>'+fish+'<div style="min-width:0"><div class="times"><span id="elapsed">0:00</span><span>'+clock(duration)+'</span></div><input id="seekRec" type="range" min="0" step=".01" value="0" max="'+duration+'" aria-label="Позиция записи"></div></div><div class="voiceActions"><button class="danger" id="discardRec">Удалить</button><button id="redoRec">Записать ещё</button></div>'+note)

  const btn=$('#playRec'),bars=[...sheet.querySelectorAll('.player rect')],seek=$('#seekRec'),elapsed=$('#elapsed')
  function button(playing){
   btn.setAttribute('aria-label',playing?'Пауза':'Воспроизвести')
   btn.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor"><path d="'+(playing?'M6 4h4v16H6zM14 4h4v16h-4z':'M6 3v18l15-9z')+'"/></svg>'
  }
  button(false)
  let analyzer,bins,buffer,source,offset=0,base=0
  function paint(t){seek.value=t;elapsed.textContent=clock(t)}
  function pause(){
   if(source){offset=Math.min(duration,ctx.currentTime-base);source.onended=null;source.stop();source.disconnect();source=null}
   cancelAnimationFrame(frame);button(false);bars.forEach(b=>b.style.transform='')
  }
  audio={pause}
  function animate(){
   if(!source||closed)return
   paint(ctx.currentTime-base)
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    analyzer.getByteFrequencyData(bins)
    bars.forEach((b,i)=>b.style.transform='scaleY('+(.56+bins[2+i*3]/510)+')')
   }
   frame=requestAnimationFrame(animate)
  }
  async function play(){
   if(source){pause();return}
   btn.disabled=true
   try{
    if(!ctx){ctx=new AudioContext();analyzer=ctx.createAnalyser();analyzer.fftSize=512;bins=new Uint8Array(analyzer.frequencyBinCount);analyzer.connect(ctx.destination)}
    await ctx.resume()
    if(!buffer)buffer=await ctx.decodeAudioData(await url.arrayBuffer())
    if(closed||!btn.isConnected)return
    duration=buffer.duration;seek.max=duration
    if(offset>=duration)offset=0
    source=ctx.createBufferSource();source.buffer=buffer;source.connect(analyzer)
    source.onended=()=>{source=null;pause();offset=0;paint(0)}
    base=ctx.currentTime-offset;source.start(0,offset);button(true);animate()
   }catch{if(!closed&&btn.isConnected)sheet.querySelector('.voiceNote').textContent='Не удалось воспроизвести запись.'}
   finally{btn.disabled=false}
  }
  btn.onclick=play
  seek.oninput=()=>{const resume=!!source;pause();offset=Number(seek.value);paint(offset);if(resume)play()}
  $('#discardRec').onclick=()=>sheet.close()
  $('#redoRec').onclick=record
 }
 record()
}

