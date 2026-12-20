async function previewPearl(file,dest,picker){
 if(file.size>20*1024*1024||!file.type.startsWith('image/'))return hint('Выберите фото до 20 МБ')
 const url=URL.createObjectURL(file),im=new Image()
 try{
  im.src=url;await im.decode()
  const c=document.createElement('canvas'),k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight))
  c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k))
  const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height)
  const blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.85))
  if(!blob||blob.size>4194304)throw Error()
  if(!picker.isConnected||state[active]?.id!==dest||sheet.open)return
  const id=crypto.randomUUID()
  panel('Отправить фото?','<div id="photoCheck"></div><p id="photoError" role="status"></p><button id="photoSend">Отправить</button>')
  $('#photoCheck').append(c)
  const btn=$('#photoSend'),err=$('#photoError')
  btn.onclick=async()=>{
   btn.disabled=true;btn.textContent='Отправляем…'
   try{
    await mediaFetch(['put',id,dest,'image','jpeg',1,0].join(':'),blob)
    if(btn.isConnected&&sheet.open)sheet.close()
    if(!live)await sync()
   }catch(e){
    err.textContent=e.message.includes('формат')?'Сервер пока не поддерживает отправку фото':e.message
    btn.textContent='Повторить';btn.disabled=false
   }
  }
 }catch{hint('Не удалось открыть фото. Попробуйте JPEG или PNG.')}
 finally{URL.revokeObjectURL(url)}
}
function pearlPhoto(m,i){
 const id=m[8]
 if(playNodes.has(id))return playNodes.get(id)
 const row=document.createElement('div')
 row.dataset.key=id;row.className='msg pearlPhoto'+(m[1]?' mine':'')
 row.innerHTML='<button class="viewPhoto" aria-label="Открыть фото">Загрузка…</button><button class="photoMore" aria-label="Действия с фото">•••</button>'
 const view=row.firstChild
 row.lastChild.onclick=()=>messageMenu(i,m)
 let url,done=false,loading=false
 async function load(){
  if(done||loading||url)return
  loading=true
  try{
   const blob=await (await mediaFetch('get:'+id)).blob()
   if(done)return
   url=URL.createObjectURL(blob)
   const img=new Image();img.alt='Фото';img.src=url;view.replaceChildren(img)
  }catch{view.textContent='Повторить загрузку'}
  finally{loading=false}
 }
 const obs=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){obs.disconnect();load()}},{root:box,rootMargin:'150px'})
 obs.observe(row)
 view.onclick=()=>{
  if(!url)return load()
  panel('Фото','<img id="largeChatPhoto" alt="Фото">')
  $('#largeChatPhoto').src=url
 }
 row.releaseClip=()=>{done=true;obs.disconnect();if(url){if($('#largeChatPhoto')?.src===url)sheet.close();URL.revokeObjectURL(url)}}
 playNodes.set(id,row)
 return row
}

