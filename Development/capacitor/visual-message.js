// The /media protocol accepts a JPEG prefix of up to 64 KiB.
async function videoPoster(source){
 const canvas=document.createElement('canvas')
 const w=source.videoWidth||source.width,h=source.videoHeight||source.height
 if(!w||!h)return null
 for(const limit of [720,480,320]){
  const scale=Math.min(1,limit/Math.max(w,h))
  canvas.width=Math.max(1,Math.round(w*scale))
  canvas.height=Math.max(1,Math.round(h*scale))
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height)
  const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.78))
  if(blob?.size&&blob.size<=65536)return blob
 }
 return null
}

function visualMessage(m,i){
 const id=m[8],movie=m[12]==='movie',gif=m[12]==='file'
 const cached=playNodes.get(id)
 if(cached){cached.refreshVisual(m);return cached}
 const row=document.createElement('div')
 row.className='msg visualMsg'+(movie?' movieMsg':'')+(m[1]?' mine':'')
 row.dataset.key=id
 row.innerHTML='<div class="visualFrame"><button class="viewPhoto"><span class="visualLoader">Загрузка…</span></button><button class="visualMenu" aria-label="Действия с сообщением">•••</button><time></time></div>'
 const frame=row.firstChild,button=frame.firstChild,more=button.nextSibling,tm=frame.lastChild
 const label=gif?'GIF':movie?'Видео':'Фото'
 if(gif){
  row.classList.add('gifMessage')
  const download=document.createElement('button')
  download.className='saveGif'
  download.setAttribute('aria-label','Сохранить GIF')
  download.textContent='GIF ↓'
  bindDownload(download,m)
  frame.append(download)
 }
 button.setAttribute('aria-label','Открыть '+label.toLowerCase())
 let eviction
 let current=m,done=false,visible=false,previewURL,fullURL,pending,video,viewer,loading=false
 row.refreshVisual=next=>{
  current=next
  if(next[11])row.dataset.unread=id
  else delete row.dataset.unread
  tm.textContent=next[2]
  if(next[1])tm.insertAdjacentHTML('beforeend',receipt(next))
  row.querySelector('strong')?.remove()
  if(next[9]){
   const author=document.createElement('strong')
   author.textContent=next[9];row.prepend(author)
  }
 }
 row.refreshVisual(m)
 more.onclick=()=>messageMenu(i,current)
 function getFull(){
  if(fullURL)return Promise.resolve(fullURL)
  if(!pending)pending=mediaBlob('get:'+id).then(async blob=>{
   if(gif){
    if(!await validGifFile(blob))throw Error('Не поддерживается')
    blob=blob.slice(0,blob.size,'image/gif')
   }
   if(!done)fullURL=URL.createObjectURL(blob)
   return fullURL
  }).finally(()=>{pending=null})
  return pending
 }
 const img=new Image()
 img.alt=label
 if(movie){
  frame.insertAdjacentHTML('beforeend','<span class="visualClock"><span></span>'+icon('M3 9H7L12 5V19L7 15H3ZM16 10L21 15M21 10L16 15')+'</span><span class="visualPlay">▶</span><span class="visualTrack"><i></i></span>')
  frame.querySelector('.visualClock span').textContent=clipTime(m[13]).padStart(5,'0')
 }
 function size(w,h){
  const atEnd=box.scrollHeight-box.scrollTop-box.clientHeight<10
  const above=!atEnd&&frame.getBoundingClientRect().bottom<=box.getBoundingClientRect().top
  const oldHeight=frame.offsetHeight,offset=box.scrollTop
  frame.style.setProperty('--ratio',w/h)
  frame.classList.add('sized')
  if(atEnd)box.scrollTop=box.scrollHeight
  else if(above)box.scrollTop=offset+frame.offsetHeight-oldHeight
 }
 function unloadVideo(){
  if(!video)return
  video.onloadedmetadata=video.ontimeupdate=null
  video.removeAttribute('src');video.load();video.remove();video=null
  if(!viewer&&fullURL){URL.revokeObjectURL(fullURL);fullURL=null}
 }
 function pause(){
  video?.pause()
  frame.classList.remove('moving')
  clearTimeout(eviction)
  if(video&&!visible&&!done)eviction=setTimeout(unloadVideo,8000)
 }
 async function autoplay(){
  if(!movie||done||!visible||viewer||document.hidden||lowData())return
  clearTimeout(eviction)
  if(reduced.matches&&previewURL)return
  try{
   const url=await getFull()
   if(!url||done||!visible||viewer||document.hidden)return
   if(!video){
    video=document.createElement('video')
    video.muted=true;video.loop=true;video.playsInline=true
    video.onloadedmetadata=()=>{if(!done&&video.videoWidth)size(video.videoWidth,video.videoHeight)}
    video.ontimeupdate=()=>{
     const ms=video.currentTime*1000
     frame.querySelector('.visualClock span').textContent=clipTime(m[13]-ms).padStart(5,'0')
     frame.querySelector('.visualTrack i').style.transform='scaleX('+Math.min(1,ms/m[13])+')'
    }
    video.src=url
    button.append(video)
   }
   if(reduced.matches)return
   await video.play()
   if(video&&!video.paused)frame.classList.add('moving')
  }catch{pause()}
 }
 async function preview(){
  if(loading||done||previewURL)return
  loading=true
  try{
   if(movie){
    try{
     const cover=await mediaBlob('cover:'+id)
     if(done)return
     previewURL=URL.createObjectURL(cover)
    }catch{
     // Older clips have no stored poster. Decode the first frame when visible.
     if(!visible||lowData())return
     await autoplay()
     return
    }
   }else previewURL=await getFull()
   if(done)return
   img.src=previewURL
   await img.decode()
   if(done)return
   button.replaceChildren(img)
   size(img.naturalWidth,img.naturalHeight)
   autoplay()
  }catch{
   if(!done)button.textContent='Повторить загрузку'
  }finally{
   loading=false
   if(movie&&!previewURL&&!done)button.querySelector('.visualLoader')?.remove()
  }
 }
 const observer=new IntersectionObserver(entries=>{
  visible=entries[entries.length-1].isIntersecting
  if(!visible){pause();return}
  clearTimeout(eviction)
  if(!previewURL)preview()
  else if(movie)autoplay()
 },{root:box,threshold:0})
 observer.observe(row)
 const visibility=()=>document.hidden?pause():autoplay()
 if(movie)document.addEventListener('visibilitychange',visibility)
 button.onclick=async()=>{
  if(done||viewer||sheet.open)return
  pause()
  panel(label,'<div class="visualViewer" role="group"></div>')
  const host=viewer=sheet.querySelector('.visualViewer')
  let player
  sheet.addEventListener('close',()=>{
   player?.pause()
   if(player){player.removeAttribute('src');player.load()}
   host.replaceChildren()
   viewer=null
   autoplay()
  },{once:true})
  host.textContent='Загрузка…'
  try{
   const url=await getFull()
   if(done||viewer!==host||!sheet.open)return
   if(movie){
    player=document.createElement('video')
    player.controls=true;player.playsInline=true
    if(previewURL)player.poster=previewURL
    player.src=url
    host.replaceChildren(player)
    player.play().catch(()=>{})
   }else{
    const full=new Image()
    full.alt=label;full.src=url
    full.onclick=()=>host.classList.toggle('zoomed')
    host.replaceChildren(full)
   }
  }catch{host.textContent='Не удалось загрузить. Закройте и попробуйте ещё раз.'}
 }
 row.releaseClip=()=>{
  done=true;observer.disconnect();document.removeEventListener('visibilitychange',visibility)
  if(viewer?.isConnected)sheet.close()
  pause()
  clearTimeout(eviction);unloadVideo()
  if(fullURL)URL.revokeObjectURL(fullURL)
  if(movie&&previewURL)URL.revokeObjectURL(previewURL)
 }
 playNodes.set(id,row)
 return row
}
