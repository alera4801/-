async function editMedia(dest,file,queue){
 const movie=file.type.startsWith('video/')
 const src=movie?document.createElement('video'):new Image(),url=URL.createObjectURL(file)
 let cleanStudio,frame,disposed=false,audio,node,recorder,stream
 function dispose(){
  if(disposed)return
  disposed=true;cleanStudio?.()
  sheet.removeEventListener("close",dispose)
  cancelAnimationFrame(frame)
  if(recorder?.state==='recording')recorder.stop()
  stream?.getTracks().forEach(t=>t.stop())
  if(movie){src.pause();src.removeAttribute("src");src.load()}
  audio?.close()
  URL.revokeObjectURL(url)
 }
 panel(movie?'Видео':'Фото','<p id="opening">Загрузка…</p>')
 const opening=$('#opening')
 if(queue)queue.release=dispose
 sheet.addEventListener('close',dispose,{once:true})
 try{
  if(movie){
   src.playsInline=true
   src.preload="auto"
   await new Promise((ok,no)=>{src.onloadeddata=ok;src.onerror=no;src.src=url})
   if(!Number.isFinite(src.duration)||src.duration<=0)throw Error()
   await new Promise(ok=>{src.addEventListener("seeked",ok,{once:true});src.currentTime=Math.min(.04,src.duration/2)})
  }else{src.src=url;await src.decode()}
 }catch{
  dispose()
  if(opening.isConnected)opening.textContent='Не удалось открыть медиа. Попробуйте отправить как файл.'
  if(queue&&opening.isConnected)queue.mount(opening)
  return
 }
 if(disposed||!opening.isConnected||!sheet.open)return dispose()
 const width=movie?src.videoWidth:src.naturalWidth,height=movie?src.videoHeight:src.naturalHeight
 const scale=Math.min(1,(movie?1280:1800)/Math.max(width,height))
 const W=Math.max(2,Math.round(width*scale/2)*2),H=Math.max(2,Math.round(height*scale/2)*2)
 const tool=(id,title,d)=>'<button type="button" data-do="'+id+'" aria-label="'+title+'">'+icon(d)+'</button>'
 const cross='M6 6L18 18M6 18L18 6',tick='M4 13L9 18L20 6'
 const root=attachmentPanel(movie?'Видео':'Фото',`
 <div class="studio ${movie?'movieStudio':''}">
 <div class="studioTop">
 ${tool('back','Назад','M20 12H4M11 5L4 12L11 19')}
 <div class="studioTitle"><b></b>${movie?'<small class="movieInfo"></small>':''}</div>
 ${tool('undo','Отменить действие','M9 5L3 10L9 15M4 10H15A5 5 0 0 1 15 20H10')}
 <button data-do="clear">Очистить</button>
 </div>
 <div class="stage"><div class="surface"><canvas></canvas><div class="cropBox"><i></i><i></i><i></i><i></i></div></div></div>
 <div class="previewBar">
 ${movie?`<div class="filmControls">
 <button class="movieSound"></button><button class="coverCancel" hidden>Отмена</button>
 <button class="coverPick">Изменить обложку ›</button><span class="timeHint" hidden></span></div>
 <div class="timeline" tabindex="0" aria-label="Перемотка">
 <div class="frames"></div><div class="trimWindow"></div>
 <span class="trimStart" role="slider" aria-label="Начало" tabindex="0"></span>
 <span class="trimEnd" role="slider" aria-label="Конец" tabindex="0"></span>
 <span class="coverMark" hidden></span><span class="playhead"></span></div>
 <button class="moviePlay" aria-label="Воспроизвести">${icon('M7 4L20 12L7 20Z')}</button>`:''}
 <input class="caption" placeholder="Добавить подпись…" maxlength="1500" aria-label="Подпись">
 <div class="sendBar"><div class="studioPill">
 ${tool('crop','Кадрирование','M6 3V16Q6 18 8 18H21M3 6H16Q18 6 18 8V21M9 3H15L12 1M15 3L12 5')}
 ${tool('paint','Рисование','M9 14L18 3Q22 1 21 5L12 16M12 16Q12 22 3 21Q6 19 6 16Q7 12 12 16Z')}
 <button data-do="hd" aria-label="Высокое качество"><span>HD</span></button>
 ${tool('tune','Коррекция','M3 6H13M17 6H21M15 3V9M3 12H7M11 12H21M9 9V15M3 18H13M17 18H21M15 15V21')}
 </div></div></div>
 <div class="cropBar">
 <div class="ruler">
 ${tool('mirror','Отразить','M12 3V6M12 9V12M12 15V18M12 21V22M9 5H3V19H9ZM15 5H21V19H15Z')}
 <label><span>0°</span><input type="range" min="-45" max="45" step=".1" value="0" aria-label="Выравнивание"></label>
 ${tool('rotate','Повернуть на 90 градусов','M4 8V3M4 8H9M4 8Q10 -1 19 6M13 8L21 15L14 22L6 15Z')}
 </div></div>
 <div class="drawBar">
 <input class="weight" type="range" min="1" max="12" value="4" aria-label="Размер">
 <div class="options"></div>
 <div class="brushes studioPill"><input type="color" value="#ff535b" aria-label="Цвет">
 ${tool('pen','Кисть','M6 19L7 14L17 4Q20 2 21 6L11 17Z M8 13L12 17M4 21H18')}
 ${tool('arrow','Стрелка','M5 19L19 5M8 5H19V16')}
 ${tool('marker','Маркер','M4 17L9 12L14 17L9 22H4ZM9 12L16 3L22 9L14 17')}
 ${tool('neon','Неон','M5 18Q2 6 11 12T19 6M4 3V7M2 5H6M19 16V22M16 19H22')}
 ${tool('erase','Ластик','M3 14L14 3L21 10L11 20H9ZM8 9L15 16M11 20H21')}
 ${tool('circle','Окружность','M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12')}
 </div></div>
 <div class="tuneBar">
 ${['Яркость','Контраст','Насыщенность'].map(label=>'<label>'+label+'<input type="range" min="0" max="200" value="100"></label>').join('')}
 ${movie?'<div class="trim">От <input aria-label="Начало" type="number" min="0" step=".1"> до <input aria-label="Конец" type="number" step=".1"> сек</div>':''}
 </div>
 <div class="decision">
 ${tool('cancel','Отмена',cross)}
 <div class="drawTabs"><button data-do="draw">Рисунок</button><button data-do="sticker">Стикер</button><button data-do="text">Текст</button></div>
 <button data-do="reset">Сбросить</button>
 ${tool('apply','Готово',tick)}
 </div></div>`,dest,send,queue)
 const get=s=>root.querySelector(s),action=id=>get('[data-do="'+id+'"]')
 const studio=get('.studio'),stage=get('.stage'),surface=get('.surface'),cropBox=get('.cropBox')
 const c=get('canvas'),ctx=c.getContext('2d'),opts=get('.options'),color=get('[type=color]'),size=get('.weight')
 const [from,to]=root.querySelectorAll('[type=number]'),play=get('.moviePlay')
 const angle=get('.ruler input'),sliders=[...root.querySelectorAll('.tuneBar input[type=range]')]
 const deliver=get('.deliver'),caption=get('.caption')
 get('.studioTop b').textContent=data[active]?.[0]||'Волна'
 get('.sendBar').append(deliver)
 deliver.setAttribute('aria-label',deliver.textContent)
 deliver.innerHTML=icon('M3 11L21 3L14 21L11 14L3 11ZM11 14L21 3')
 if(get('.selectedMedia'))get('.previewBar').prepend(get('.selectedMedia'))
 const layers=[],overlay=document.createElement('canvas'),ink=overlay.getContext('2d')
 overlay.width=W;overlay.height=H
 let current,start,drag,locked=false,mode='preview',brush='pen',tab='draw',snapshot,handle,initialBox,dirty=true
 let turns=0,mirror=false,crop=null,hd=false,transform,film,output
 const dims=()=>turns%2?[H,W]:[W,H]
 const full=()=>[0,0,...dims()]
 const area=()=>mode==='crop'?full():crop||full()
 const changed=()=>layers.length||crop||turns||mirror||+angle.value||sliders.some(s=>+s.value!==100)
 function fit(){
  const k=Math.min(stage.clientWidth/c.width,stage.clientHeight/c.height)
  surface.style.width=c.width*k+'px'
  surface.style.height=c.height*k+'px'
 }
 const observer=new ResizeObserver(fit)
 observer.observe(stage)
 function drawCrop(){
  const [x,y,w,h]=crop||full(),[a,b]=dims()
  Object.assign(cropBox.style,{left:x/a*100+'%',top:y/b*100+'%',width:w/a*100+'%',height:h/b*100+'%'})
 }
 function renderInk(){
  ink.clearRect(0,0,W,H)
  for(const l of layers){
   ink.save()
   ink.lineCap=ink.lineJoin='round'
   ink.fillStyle=ink.strokeStyle=l.color
   if(l.points){
    const [x,y]=l.points[0],[u,v]=l.points.at(-1)
    if(l.brush==='marker')ink.globalAlpha=.4
    if(l.brush==='erase')ink.globalCompositeOperation='destination-out'
    if(l.brush==='neon'){ink.shadowColor=l.color;ink.shadowBlur=l.size*2;ink.strokeStyle='#fff'}
    ink.lineWidth=l.size;ink.beginPath()
    if(l.brush==='circle')ink.ellipse((x+u)/2,(y+v)/2,Math.abs(u-x)/2,Math.abs(v-y)/2,0,0,Math.PI*2)
    else if(l.brush==='arrow'){
     const a=Math.atan2(v-y,u-x),len=Math.min(l.size*5,Math.hypot(u-x,v-y)/2)
     ink.moveTo(x,y);ink.lineTo(u,v)
     for(const side of [-.6,.6]){ink.moveTo(u,v);ink.lineTo(u-len*Math.cos(a+side),v-len*Math.sin(a+side))}
    }else for(const point of l.points)ink.lineTo(...point)
    ink.stroke()
   }else{
    ink.translate(l.x,l.y);ink.rotate(l.rotation);ink.scale(l.flip,1)
    if(l.img)ink.drawImage(l.img,-l.size/2,-l.size/2,l.size,l.size)
    else{
     ink.font='bold '+l.size+'px sans-serif';ink.textAlign='center';ink.textBaseline='middle'
     ink.strokeStyle='#0009';ink.lineWidth=l.size/14
     ink.strokeText(l.text,0,0,l.max);ink.fillText(l.text,0,0,l.max)
    }
   }
   ink.restore()
  }
  dirty=false
 }
 function paint(){
  if(disposed)return
  if(queue)queue.changed=!!(caption.value||changed()||(movie&&(+from.value!==0||+to.value!==src.duration)))
  const [x,y,w,h]=area(),[dw,dh]=dims()
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;fit()}
  const rad=+angle.value*Math.PI/180,scale=Math.cos(rad)+Math.abs(Math.sin(rad))*Math.max(dw/dh,dh/dw)
  ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)
  ctx.save()
  ctx.translate(dw/2-x,dh/2-y);ctx.rotate(rad);ctx.scale(mirror?-scale:scale,scale)
  ctx.rotate(turns*Math.PI/2);ctx.translate(-W/2,-H/2)
  transform=ctx.getTransform()
  const [light,contrast,sat]=sliders.map(s=>s.value)
  if(sliders.some(s=>+s.value!==100))ctx.filter='brightness('+light+'%) contrast('+contrast+'%) saturate('+sat+'%)'
  ctx.drawImage(src,0,0,W,H)
  ctx.filter='none'
  if(dirty)renderInk()
  if(layers.length)ctx.drawImage(overlay,0,0)
  ctx.restore()
  if(output)output.getContext('2d').drawImage(c,0,0,output.width,output.height)
  if(mode==='crop')drawCrop()
 }
 function loop(){
  paint();film.progress()
  if(!src.paused&&!disposed)frame=requestAnimationFrame(loop)
 }
 function movieSize(){
  const k=hd?1:Math.min(1,480/Math.min(c.width,c.height))
  return [c.width,c.height].map(n=>Math.max(2,2*Math.round(n*k/2)))
 }
 function originalMovie(){
  return !src.muted&&!changed()&&!+from.value&&+to.value===src.duration&&file.size<=12582912&&
   ['video/webm','video/mp4'].includes(file.type)&&(hd||Math.min(width,height)<=480)
 }
 const videoRate=ms=>Math.min(hd?5000000:2200000,Math.floor(80000000000/ms))
 function describe(){
  const duration=+to.value-+from.value,raw=originalMovie()
  const [w,h]=raw?[width,height]:movieSize()
  const bytes=raw?file.size:(videoRate(duration*1000)+(src.muted?0:128000))*duration/8
  const size=bytes<1048576?Math.ceil(bytes/1024)+' КБ':(bytes/1048576).toFixed(1)+' МБ'
  action('hd').innerHTML='<span>'+(hd?'HD':'SD')+'</span><small>'+Math.min(w,h)+'</small>'
  return w+'×'+h+' · '+clipTime(duration*1000)+' · '+(raw?'':'≈ ')+size
 }
 if(movie){
  film=videoStrip({root,src,url,from,to,play,describe,busy:()=>locked})
  src.onplay=()=>{cancelAnimationFrame(frame);loop()}
  src.onseeked=paint
  from.onchange=to.onchange=e=>{
   src.pause()
   from.value=Math.max(0,Math.min(+from.value,src.duration-.05))
   to.value=Math.min(src.duration,+from.value+300,Math.max(+from.value+.05,+to.value))
   src.currentTime=+e.target.value
  }
 }

 function repaint(){dirty=true;paint()}
 function resize(){
  if(!current)return
  current.size=Math.min(c.width,c.height)*size.value*(current.points?(['marker','erase'].includes(current.brush) ? .009 : .0025):current.img ? .061 : .022)
  current.color=color.value
  repaint()
 }
 color.oninput=size.oninput=resize
 function project(x,y){
  const p=new DOMPoint(x,y).matrixTransform(transform.inverse())
  return [p.x,p.y]
 }
 function place(layer){
  const [x,y]=project(c.width/2,c.height/2)
  current={x,y,rotation:-Math.atan2(transform.b,transform.a)*(mirror?-1:1)+(mirror?Math.PI:0),flip:mirror?-1:1,max:c.width*.94,...layer}
  layers.push(current);resize()
 }
 function choose(name){
  current=null;tab=name
  studio.dataset.tab=name
  for(const key of ['draw','text','sticker'])action(key).setAttribute('aria-pressed',String(name===key))
  opts.replaceChildren()
  if(tab==='text'){
   opts.innerHTML='<input placeholder="Введите текст" maxlength="80"><button>Добавить</button>'
   const input=opts.firstChild
   opts.lastChild.onclick=()=>{if(input.value.trim()){place({text:input.value.trim()});input.value='';input.blur()}}
   input.onkeydown=e=>{if(e.key==='Enter')opts.lastChild.click()}
   input.focus()
  }
  if(tab==='sticker')pack.forEach((url,i)=>{
   const img=new Image()
   img.src=url;img.alt=titles[i];img.loading='lazy'
   img.onclick=()=>{if(img.naturalWidth)place({img})}
   opts.append(img)
  })
 }
 function setMode(name){
  if(movie)src.pause()
  if(mode==='paint'&&name!=='paint')opts.replaceChildren()
  current=drag=null
  mode=studio.dataset.mode=name
  if(name!=='preview'){
   snapshot={turns,mirror,crop,angle:angle.value,layers:layers.map(l=>({...l})),values:sliders.map(s=>s.value),trim:movie&&[from.value,to.value]}
  }
  if(name==='paint')choose('draw')
  if(name==='crop')drawCrop()
  repaint();fit();if(movie&&name==='preview')film.refresh()
 }
 function updateAngle(){
  get('.ruler span').textContent=Number(angle.value).toFixed(1)+'°'
  paint()
 }
 function cancel(){
  if(film?.choosing){film.cancel();return}
  if(mode==='preview'){sheet.close();return}
  turns=snapshot.turns;mirror=snapshot.mirror;crop=snapshot.crop
  angle.value=snapshot.angle
  layers.splice(0,layers.length,...snapshot.layers)
  sliders.forEach((s,i)=>s.value=snapshot.values[i])
  if(movie)[from.value,to.value]=snapshot.trim
  updateAngle();setMode('preview')
 }
 root.editorBack=cancel
 const onCancel=e=>{if(mode!=='preview'||film?.choosing){e.preventDefault();cancel()}}
 sheet.addEventListener('cancel',onCancel)
 cleanStudio=()=>{film?.dispose();observer.disconnect();sheet.removeEventListener('cancel',onCancel)}
 action('back').onclick=action('cancel').onclick=cancel
 for(const name of ['paint','crop','tune'])action(name).onclick=()=>setMode(name)
 for(const name of ['draw','text','sticker'])action(name).onclick=()=>choose(name)
 for(const button of root.querySelectorAll('.brushes button')){
  button.onclick=()=>{
   current=null
   brush=button.dataset.do
   for(const b of root.querySelectorAll('.brushes button'))b.setAttribute('aria-pressed',String(b===button))
  }
 }
 action('pen').click()
 action('reset').onclick=()=>{
  if(mode==='crop'){crop=null;angle.value=0;turns=0;mirror=false;updateAngle()}
  else{sliders.forEach(s=>s.value=100);if(movie){from.value=0;to.value=Math.min(src.duration,300)}}
  paint()
 }
 action('apply').onclick=()=>{
  if(mode==='paint'&&tab==='text')opts.lastChild.click()
  setMode('preview')
 }
 action('undo').onclick=()=>{current=null;layers.pop();repaint()}
 action('clear').onclick=()=>{current=null;layers.length=0;repaint()}
 action('hd').onclick=()=>{hd=!hd;action('hd').setAttribute('aria-pressed',String(hd));film?.refresh()}
 action('rotate').onclick=()=>{
  const [x,y,w,h]=crop||full(),height=dims()[1]
  if(crop)crop=[height-y-h,x,h,w]
  turns=(turns+(mirror?3:1))%4
  paint()
 }
 action('mirror').onclick=()=>{
  if(crop)crop=[dims()[0]-crop[0]-crop[2],...crop.slice(1)]
  mirror=!mirror;angle.value=-Number(angle.value);updateAngle()
 }
 angle.oninput=updateAngle
 sliders.forEach(s=>s.oninput=paint)
 caption.oninput=()=>{if(queue)queue.changed=true}
 const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
 function point(e){
  const r=c.getBoundingClientRect()
  const x=clamp((e.clientX-r.left)*c.width/r.width,0,c.width),y=clamp((e.clientY-r.top)*c.height/r.height,0,c.height)
  return mode==='crop'?[x,y]:project(x,y)
 }
 c.onpointerdown=e=>{
  if(drag||!e.isPrimary||locked||!['crop','paint'].includes(mode))return
  c.setPointerCapture(e.pointerId)
  start=drag=point(e)
  if(mode==='crop'){
   initialBox=crop||full()
   const [x,y,w,h]=initialBox,d=Math.min(c.width/c.clientWidth*28,w/3,h/3)
   handle=(Math.abs(start[0]-x)<d?'l':Math.abs(start[0]-x-w)<d?'r':'')+(Math.abs(start[1]-y)<d?'t':Math.abs(start[1]-y-h)<d?'b':'')
   if(!handle&&crop&&start[0]>x&&start[0]<x+w&&start[1]>y&&start[1]<y+h)handle='move'
   return
  }
  if(tab==='draw')place({points:[start,start],brush})
  else current=layers.findLast(l=>!l.points&&Math.abs(l.y-start[1])<l.size&&Math.abs(l.x-start[0])<(l.img?l.size:c.width/2))||current
 }
 function move(e){
  if(!drag||!e.isPrimary)return
  drag=point(e)
  if(mode==='crop'){
   const [x,y,w,h]=initialBox,[a,b]=drag
   let left=x,top=y,right=x+w,bottom=y+h
   const min=Math.min(24,c.width,c.height)
   if(handle==='move'){
    left=clamp(x+a-start[0],0,c.width-w);top=clamp(y+b-start[1],0,c.height-h)
    right=left+w;bottom=top+h
   }else if(!handle){
    left=Math.min(a,start[0]);top=Math.min(b,start[1]);right=Math.max(a,start[0]);bottom=Math.max(b,start[1])
    if(right-left<min||bottom-top<min)return
   }else{
    if(handle.includes('l'))left=clamp(a,0,right-min)
    if(handle.includes('r'))right=clamp(a,left+min,c.width)
    if(handle.includes('t'))top=clamp(b,0,bottom-min)
    if(handle.includes('b'))bottom=clamp(b,top+min,c.height)
   }
   crop=[left,top,right-left,bottom-top].map(v=>2*Math.floor(v/2))
   drawCrop();return
  }
  if(tab==='draw')current.points.push(drag)
  else if(current)[current.x,current.y]=drag
  repaint()
 }
 c.onpointermove=move
 c.onpointercancel=()=>{drag=null}
 c.onpointerup=e=>{if(e.isPrimary){move(e);drag=null}}
 setMode('preview')

 async function send(upload){
  locked=true
  const controls=root.querySelectorAll('button:not(.deliver):not([data-do=back]),input,.options')
  controls.forEach(b=>b.inert=true)
  try{
   if(!movie)return await upload('image','jpeg',1,hd?await new Promise(ok=>c.toBlob(ok,"image/jpeg",.96)):await compressPhoto(c))
   src.pause()
   const a=+from.value,b=+to.value,ms=Math.round((b-a)*1000)
   if(!(a>=0&&b<=src.duration+.001&&ms>0&&ms<=300000))throw Error('Выберите фрагмент до 5 минут')
   const seekTo=t=>new Promise((ok,no)=>{
    const timer=setTimeout(()=>no(Error('Ошибка перемотки')),8000)
    src.addEventListener('seeked',()=>{clearTimeout(timer);ok()},{once:true})
    src.currentTime=t
   })
   const first=a||Math.min(.04,b/2)
   await seekTo(Math.min(b-.001,Math.max(a,film.cover??first)))
   if(disposed)return
   paint()
   const poster=await videoPoster(c)
   if(disposed)return
   if(originalMovie()&&file.size+(poster?.size||0)<=12582912)
    return await upload('movie',file.type.split('/')[1],ms,file,poster)
   if(film.cover!==null)await seekTo(first)
   if(disposed)return
   const [w,h]=movieSize()
   if(w!==c.width||h!==c.height){
    output=document.createElement('canvas');output.width=w;output.height=h
   }
   paint()
   stream=(output||c).captureStream(30)
   let out
   if(!src.muted){
    if(!audio){audio=new AudioContext();node=audio.createMediaElementSource(src);node.connect(audio.destination)}
    await audio.resume()
    out=audio.createMediaStreamDestination()
    node.connect(out)
    stream.addTrack(out.stream.getAudioTracks()[0])
   }
   const parts=[]
   try{
    recorder=new MediaRecorder(stream,{mimeType:out?'video/webm;codecs=vp8,opus':'video/webm;codecs=vp8',videoBitsPerSecond:videoRate(ms)})
    await new Promise((ok,no)=>{
     let bytes=0
     const timer=setInterval(()=>{
      root.querySelector('output').textContent='Обработка · '+Math.min(100,Math.round((src.currentTime-a)*100000/ms))+'%'
      if(src.currentTime>=b||src.ended)src.pause()
     },50)
     const end=()=>{clearInterval(timer);if(recorder.state==='recording')recorder.stop()}
     recorder.ondataavailable=e=>{parts.push(e.data);bytes+=e.data.size;if(bytes>12582912)src.pause()}
     recorder.onerror=()=>{end();no(Error('Ошибка записи'))}
     recorder.onstop=()=>{end();src.currentTime<b-.12?no(Error('Обработка прервана')):ok()}
     src.addEventListener('pause',end,{once:true})
     recorder.start(500)
     src.play().catch(e=>{end();no(e)})
    })
   }finally{if(out)node.disconnect(out)}
   await upload('movie','webm',ms,new Blob(parts),poster)
  }finally{stream?.getTracks().forEach(t=>t.stop());output=null;locked=false;controls.forEach(b=>b.inert=false)}
 }
}
