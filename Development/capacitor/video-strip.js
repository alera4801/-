// Decode the strip independently so seeking for a thumbnail never moves the playhead.
function videoStrip({root,src,url,from,to,play,describe,busy}){
 const get=s=>root.querySelector(s),studio=get('.studio'),track=get('.timeline')
 const duration=src.duration,frames=get('.frames'),marker=get('.playhead')
 const cover=get('.coverPick'),sound=get('.movieSound'),label=get('.timeHint')
 const decoder=document.createElement('video')
 let closed=false,drag=null,coverAt=null,prior,covering=false,hide,abortSeek
 const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
 const percent=n=>100*n/duration+'%'
 const a=()=>+from.value,b=()=>+to.value
 const start=get('.trimStart'),end=get('.trimEnd')
 from.value=0;to.value=Math.min(300,duration)
 function refresh(){
  track.style.setProperty('--first',percent(a()))
  track.style.setProperty('--last',percent(b()))
  for(const handle of [start,end]){
   handle.setAttribute('aria-valuenow',(handle===start?a():b()).toFixed(2))
   handle.setAttribute('aria-valuemax',duration)
  }
  if(coverAt!==null)coverAt=clamp(coverAt,a(),b())
  get('.coverMark').hidden=coverAt===null
  get('.coverMark').style.left=percent(coverAt||0)
  get('.movieInfo').textContent=describe()
  progress()
 }
 function progress(){
  marker.style.left=percent(clamp(src.currentTime,a(),b()))
  if(src.currentTime>=b()&&!src.paused)src.pause()
 }
 function scrub(t,kind){
  if(busy())return
  src.pause()
  const min=Math.min(.25,duration)
  if(kind==='start'){
   from.value=clamp(t,0,b()-min)
   if(b()-a()>300)to.value=a()+300
   t=a()
  }else if(kind==='end'){
   to.value=clamp(t,a()+min,duration)
   if(b()-a()>300)from.value=b()-300
   t=b()
  }else t=clamp(t,a(),b())
  src.currentTime=Math.min(duration-.001,t)
  if(covering)coverAt=src.currentTime
  label.textContent=clipClock(Math.floor(t))+'.'+Math.floor((t%1)*10)
  label.hidden=false
  clearTimeout(hide)
  hide=setTimeout(()=>label.hidden=true,1100)
  refresh()
 }
 function move(e){
  if(!drag||drag.id!==e.pointerId)return
  const r=track.getBoundingClientRect()
  scrub((e.clientX-r.left-drag.offset)*duration/r.width,drag.kind)
 }
 track.onpointerdown=e=>{
  if(!e.isPrimary||busy())return
  const r=track.getBoundingClientRect(),x=e.clientX-r.left
  const l=r.width*a()/duration,h=r.width*b()/duration
  const kind=covering?'seek':Math.min(Math.abs(l-x),Math.abs(h-x))<18?(Math.abs(l-x)<Math.abs(h-x)?'start':'end'):'seek'
  drag={id:e.pointerId,kind,offset:kind==='seek'?0:x-(kind==='start'?l:h)}
  track.setPointerCapture(e.pointerId)
  move(e)
 }
 track.onpointermove=move
 track.onpointerup=track.onpointercancel=()=>{drag=null}
 for(const [el,kind] of [[start,'start'],[end,'end'],[track,'seek']]){
  el.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return
   e.stopPropagation();e.preventDefault()
   scrub((kind==='start'?a():kind==='end'?b():src.currentTime)+(e.key==='ArrowRight' ? .1 : -.1),kind)
  }
 }
 function toggleCover(accept){
  if(busy())return
  src.pause()
  covering=!covering
  studio.classList.toggle('coverMode',covering)
  if(covering){
   prior=coverAt
   scrub(coverAt??src.currentTime,'seek')
  }else if(!accept)coverAt=prior
  cover.textContent=covering?'Готово ✓':'Изменить обложку ›'
  get('.coverCancel').hidden=!covering
  refresh()
 }
 cover.onclick=()=>toggleCover(true)
 get('.coverCancel').onclick=()=>toggleCover(false)
 function mute(){
  sound.innerHTML=icon('M3 9H7L12 5V19L7 15H3Z'+(src.muted?'M16 10L21 15M21 10L16 15':'M16 8Q20 12 16 16M19 5Q25 12 19 19'))
  sound.setAttribute('aria-label',src.muted?'Включить звук':'Убрать звук из видео')
  sound.setAttribute('aria-pressed',String(src.muted))
 }
 sound.onclick=()=>{src.muted=!src.muted;mute();refresh()}
 mute()
 play.onclick=()=>{
  if(covering||busy())return
  if(!src.paused)return src.pause()
  if(src.currentTime>=b()-.03||src.currentTime<a())src.currentTime=a()
  src.play().catch(()=>hint('Не удалось воспроизвести видео'))
 }
 get('.stage').onclick=()=>{if(studio.dataset.mode==='preview')play.click()}
 const playing=()=>{
  studio.classList.toggle('playing',!src.paused)
  play.setAttribute('aria-label',src.paused?'Воспроизвести':'Пауза')
 }
 src.addEventListener('play',playing)
 src.addEventListener('pause',playing)
 src.ontimeupdate=progress
 decoder.muted=true;decoder.playsInline=true;decoder.preload='auto'
 const count=Math.max(7,Math.min(14,Math.round(root.clientWidth/38)))
 for(let i=0;i<count;i++){
  const image=document.createElement('canvas')
  image.width=image.height=88
  frames.append(image)
 }
 async function thumbnails(){
  decoder.src=url
  for(const [i,image] of [...frames.children].entries()){
   if(closed)return
   const ok=await new Promise(resolve=>{
    const finish=success=>{
     clearTimeout(limit);decoder.onseeked=decoder.onerror=abortSeek=null;resolve(success)
    }
    const limit=setTimeout(()=>finish(false),4000)
    abortSeek=decoder.onerror=()=>finish(false)
    decoder.onseeked=()=>finish(true)
    const seek=()=>decoder.currentTime=duration*(i+.5)/count
    if(decoder.readyState)seek()
    else decoder.onloadedmetadata=seek
   })
   if(closed||!ok)break
   const w=decoder.videoWidth,h=decoder.videoHeight,n=Math.min(w,h)
   image.getContext('2d').drawImage(decoder,(w-n)/2,(h-n)/2,n,n,0,0,88,88)
   image.classList.add('decoded')
  }
 }
 function releaseDecoder(){
  decoder.onloadedmetadata=null
  decoder.removeAttribute('src');decoder.load()
 }
 thumbnails().catch(()=>{}).finally(releaseDecoder)
 return {
  refresh,progress,
  get cover(){return coverAt},
  get choosing(){return covering},
  cancel:()=>toggleCover(false),
  dispose(){closed=true;clearTimeout(hide);abortSeek?.();releaseDecoder()}
 }
}
