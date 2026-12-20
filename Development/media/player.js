async function mediaFetch(meta,body){
 const r=await fetch('/media',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Volna-Media':meta},body:body||new Blob(),signal:AbortSignal.timeout(125000)})
 if(!r.ok){
  const info=await r.json().catch(()=>({}))
  throw Error(info.error||(r.status===401?'Войдите заново':'Ошибка передачи. Попробуйте ещё раз.'))
 }
 return r
}
let nowPlaying=null
const playNodes=new Map()
function stopMedia(){
 for(const n of playNodes.values())n.releaseClip()
 playNodes.clear();nowPlaying=null
}
function mediaRow(m,i){
 const id=m[8],video=m[12]==='video',duration=m[13]/1000
 if(playNodes.has(id))return playNodes.get(id)
 const row=document.createElement('div')
 row.className='msg clipMsg '+(video?'circleMsg':'soundMsg')+(m[1]?' mine':'')
 row.dataset.key=id
 row.innerHTML=video?'<div class="clipDisk"><video playsinline preload="none"></video><button class="clipPlay" aria-label="Смотреть видео">'+startShape+'</button><span class="clipDuration">'+clipTime(m[13])+'</span></div>':'<button class="clipPlay" aria-label="Слушать сообщение">'+startShape+'</button>'+approved.fish+'<div class="soundSeek"><div><span class="elapsedClip">0:00</span><span>'+clipTime(m[13])+'</span></div><input type="range" min="0" max="'+duration+'" step=".01" value="0" aria-label="Перемотка"></div><audio preload="none"></audio>'
 const el=row.querySelector('audio,video'),btn=row.querySelector('.clipPlay'),seek=row.querySelector('input'),bars=row.querySelectorAll('svg[role=img] rect')
 const options=document.createElement('button')
 options.type='button';options.className='clipMenu';options.setAttribute('aria-label','Действия с записью')
 options.innerHTML='•••'
 options.onclick=()=>messageMenu(i,m)
 row.append(options)
 let url,cover,disposed=false,loading=false,obs,position=0,frame,ac,analyser,dataArray
 if(video){
  obs=new IntersectionObserver(entries=>{
   if(!entries.some(x=>x.isIntersecting))return
   obs.disconnect()
   mediaFetch('cover:'+id).then(r=>r.blob()).then(b=>{if(!disposed)el.poster=cover=URL.createObjectURL(b)}).catch(()=>{})
  },{root:box,rootMargin:'200px'})
  obs.observe(row)
 }
 function update(){
  const t=el.currentTime
  if(video){
   row.querySelector('.clipDisk').style.setProperty('--pos',Math.min(360,t/duration*360)+'deg')
   row.querySelector('.clipDuration').textContent=clipTime(Math.max(0,m[13]-t*1000))
  }else{
   seek.value=t;row.querySelector('.elapsedClip').textContent=clipClock(t)
  }
 }
 function animate(){
  if(disposed||el.paused)return
  if(analyser&&!reduced.matches){
   analyser.getByteFrequencyData(dataArray)
   bars.forEach((b,k)=>b.style.transform='scaleY('+(.54+dataArray[2+k*3]/490)+')')
  }
  frame=requestAnimationFrame(animate)
 }
 el.onplay=()=>{
  if(nowPlaying&&nowPlaying!==el)nowPlaying.pause()
  nowPlaying=el;row.classList.add('playing')
  btn.innerHTML=pauseShape;btn.setAttribute('aria-label','Пауза')
  animate()
 }
 el.onpause=()=>{
  if(nowPlaying===el)nowPlaying=null
  row.classList.remove('playing');btn.innerHTML=startShape
  btn.setAttribute('aria-label',video?'Смотреть видео':'Слушать сообщение')
  cancelAnimationFrame(frame);bars.forEach(b=>b.style.transform='')
 }
 el.ontimeupdate=update
 el.onended=()=>{el.currentTime=0;update()}
 el.onloadedmetadata=()=>{if(position){el.currentTime=position;position=0}}
 if(seek)seek.oninput=()=>{if(el.readyState)el.currentTime=Number(seek.value);else position=Number(seek.value)}
 async function play(){
  if(loading||disposed)return
  if(!el.paused){el.pause();return}
  loading=true;row.classList.add('loading')
  try{
   if(!video&&!ac&&window.AudioContext){
    ac=new AudioContext();analyser=ac.createAnalyser();analyser.fftSize=512;dataArray=new Uint8Array(analyser.frequencyBinCount)
    ac.createMediaElementSource(el).connect(analyser);analyser.connect(ac.destination)
   }
   if(ac)await ac.resume()
   if(!url){
    const blob=await (await mediaFetch('get:'+id)).blob()
    if(disposed)return
    url=URL.createObjectURL(blob);el.src=url
   }
   if(!disposed&&!document.hidden)await el.play()
  }catch(e){if(!disposed)hint(e.name==='Error'?e.message:'Нажмите ещё раз для воспроизведения')}
  finally{loading=false;row.classList.remove('loading')}
 }
 btn.onclick=play
 if(video)el.onclick=play
 row.releaseClip=()=>{
  disposed=true;obs?.disconnect();cancelAnimationFrame(frame)
  el.pause();el.removeAttribute('src');el.load()
  if(ac)ac.close().catch(()=>{})
  for(const u of [url,cover])if(u)URL.revokeObjectURL(u)
 }
 playNodes.set(id,row)
 return row
}
function reconcileMessages(nodes){
 const keep=new Set(nodes)
 for(const node of Array.from(box.children))if(!keep.has(node))node.remove()
 for(const [id,n] of playNodes)if(!keep.has(n)){n.releaseClip();playNodes.delete(id)}
 nodes.forEach((node,i)=>{if(node!==box.children[i])box.insertBefore(node,box.children[i]||null)})
}
function renderMedia(m,i){
 const el=mediaRow(m,i)
 if(m[11])el.dataset.unread=m[8];else delete el.dataset.unread
 el.querySelector('time')?.remove()
 el.querySelector('strong')?.remove()
 if(m[9]){const author=document.createElement('strong');author.textContent=m[9];el.prepend(author)}
 const tm=document.createElement('time')
 tm.textContent=m[2]
 if(m[1])tm.insertAdjacentHTML('beforeend',receipt(m))
 el.append(tm)
 return el
}
