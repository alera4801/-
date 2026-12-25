const attachIcons=[
'M4 4H20V20H4ZM4 16L10 10L16 16L19 13L20 14M15 8h1',
'M3 7H7L9 4H15L17 7H21V20H3ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13',
'M3 6H15V18H3ZM15 10L21 7V17L15 14',
'M3 5H10L12 8H21V19H3Z',
'M12 22Q4 14 4 10A8 8 0 1 1 20 10Q20 14 12 22ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10',
'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7M4 21Q4 14 12 14Q20 14 20 21Z']
function bindAttachments(button,dest){
 button.setAttribute('aria-label','Вложения')
 button.onclick=e=>{
  e.preventDefault()
  closePearls()
  const labels=['Галерея','Фото','Видео','Файл','Локация','Контакт']
  panel('Вложения','<div id="attachGrid">'+labels.map((label,i)=>'<button><span>'+icon(attachIcons[i])+'</span>'+label+'</button>').join('')+'</div>')
  sheet.querySelectorAll('#attachGrid button').forEach((b,i)=>b.onclick=()=>{
   if(i>=4)return shareCard(dest,i===5)
   const input=document.createElement('input')
   input.type='file'
   input.multiple=i===0||i===3
   input.accept=['image/*,video/*','image/*','video/*','*/*'][i]
   if(i===1||i===2)input.setAttribute('capture','environment')
   input.hidden=true
   b.parentNode.querySelector('input')?.remove()
   b.after(input)
   input.onchange=()=>{
    const file=input.files[0]
    if(!file||!input.isConnected||!sheet.open||state[active]?.id!==dest)return
    if(input.files.length>1)return selectionPanel(dest,Array.from(input.files),i===3)
    if(i===3)return filePanel(dest,file)
    editMedia(dest,file)
   }
   input.click()
  })
 }
}
function attachmentPanel(title,content,dest,submit,queue){
 panel(title,'<div id="attachEdit">'+content+'<output role="status"></output><button class="deliver">Отправить</button></div>')
 const root=$('#attachEdit'),btn=root.querySelector('.deliver'),status=root.querySelector('output')
 const nonce=crypto.randomUUID()
 if(queue)queue.mount(root)
 btn.onclick=async()=>{
  if(btn.disabled)return
  btn.disabled=true
  status.textContent='Подготовка…'
  const check=()=>{
   if(!root.isConnected||!sheet.open||state[active]?.id!==dest)throw Error('Отправка отменена')
  }
  try{
   check()
   await submit(async(kind,type,duration,blob,poster)=>{
    check()
    if(!blob||blob.size>(kind==='image'?4194304:12582912))throw Error('Слишком большой файл')
    const cover=poster&&blob.size+poster.size<=12582912?poster:null
    status.textContent='Отправляем…'
    const response=await mediaFetch(['put',nonce,dest,kind,type,duration,cover?.size||0].join(':'),cover?new Blob([cover,blob]):blob)
    const caption=root.querySelector('.caption')?.value.trim()
    if(caption){
     const result=await response.json()
     try{await sendInOrder({dest,body:caption,stamp:null,replyTo:result.id})}
     catch{throw Error('Медиа отправлено. Повторите отправку подписи.')}
    }
   })
   if(root.isConnected&&sheet.open){if(queue)queue.sent();else sheet.close()}
   if(!live)await sync()
  }catch(err){status.textContent=err.message;btn.disabled=false}
 }
 return root
}
function fileEnvelope(file){
 const name=new TextEncoder().encode(file.name)
 if(name.length>240)throw Error('Сократите имя файла')
 if(!file.size||file.size+name.length+2>12582912)throw Error('Выберите непустой файл до 12 МБ')
 return new Blob([new Uint8Array([0,name.length]),name,file])
}
function filePanel(dest,file,queue){
 const root=attachmentPanel('Файл','<b></b><small></small>',dest,upload=>upload('file','bin',1,fileEnvelope(file)),queue)
 root.querySelector('b').textContent=file.name
 root.querySelector('small').textContent=Math.ceil(file.size/1024)+' КБ'
}
function shareCard(dest,contact){
 const root=attachmentPanel(contact?'Контакт':'Локация','<button class="lookup">'+(contact?'Выбрать номер из контактов':'Моё местоположение')+'</button>'+
 (contact?'<input placeholder="Имя" maxlength="100"><input type="tel" placeholder="Телефон">':'<input placeholder="Широта"><input placeholder="Долгота">'),dest,()=>{
  const x=a.value.trim(),y=b.value.trim(),lat=Number(x.replace(',','.')),lon=Number(y.replace(',','.'))
  if(!x||!y||(contact?!/^\+?[\d ()-]{3,32}$/.test(y):!(Math.abs(lat)<=90&&Math.abs(lon)<=180)))throw Error('Проверьте оба поля')
  const body=contact?'Контакт · '+x+'\n'+y:'Местоположение\nhttps://www.openstreetmap.org/?mlat='+lat+'&mlon='+lon+'#map=16/'+lat+'/'+lon
  return sendInOrder({dest,body,stamp:null})
 })
 const [a,b]=root.querySelectorAll('input'),status=root.querySelector('output')
 root.querySelector('.lookup').onclick=async()=>{
  try{
   if(contact){
    if(window.VolnaFiles){
     VolnaFiles.onmessage=e=>{const p=JSON.parse(e.data);if(p.name){a.value=p.name;b.value=p.phone}else status.textContent='Введите контакт вручную'}
     VolnaFiles.postMessage('contact')
    }else{
     const [p]=await navigator.contacts.select(['name','tel'],{multiple:false})
     a.value=p.name[0];b.value=p.tel[0]
    }
   }else{
    status.textContent='Определяем координаты…'
    navigator.geolocation.getCurrentPosition(({coords})=>{
     a.value=coords.latitude.toFixed(6);b.value=coords.longitude.toFixed(6);status.textContent=''
    },()=>status.textContent='Нет доступа к геолокации. Введите координаты вручную',{timeout:12000,enableHighAccuracy:true})
   }
  }catch{status.textContent='Введите данные вручную'}
 }
}
function bindDownload(open,m){
 const id=m[8]
 open.onclick=async()=>{
  if(window.VolnaFiles){
   VolnaFiles.onmessage=e=>hint(JSON.parse(e.data).saved?'Файл сохранён':'Файл не сохранён')
   return VolnaFiles.postMessage(JSON.stringify({id,name:m[0]}))
  }
  open.disabled=true
  try{
   const blob=await mediaBlob('get:'+id)
   if(!open.isConnected)return
   const link=document.createElement('a')
   link.href=URL.createObjectURL(blob);link.download=m[0];link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }catch{hint('Не удалось загрузить вложение')}
  finally{open.disabled=false}
 }
}
function attachmentRow(m,i){
 const id=m[8]
 if(playNodes.has(id))return playNodes.get(id)
 const row=document.createElement('div')
 row.className='msg attachment'+(m[1]?' mine':'')
 row.dataset.key=id
 const open=document.createElement('button'),menu=document.createElement('button')
 open.textContent='↓  '+m[0]
 menu.textContent='•••'
 menu.onclick=()=>messageMenu(i,m)
 row.append(open,menu)
 bindDownload(open,m)
 row.releaseClip=()=>{}
 playNodes.set(id,row)
 return row
}
function sharedLink(el,text){
 const contact=/^Контакт · ([^\n]{1,100})\n(\+?[\d ()-]{3,32})$/.exec(text)
 const map=/^Местоположение\nhttps:\/\/www\.openstreetmap\.org\/\?mlat=(-?[\d.]+)&mlon=(-?[\d.]+)#map=16\/\1\/\2$/.exec(text)
 if(!contact&&!map)return false
 const link=document.createElement('a')
 link.className='sharedLink'
 link.innerHTML=icon(attachIcons[contact?5:4])
 link.append(document.createTextNode(contact?contact[1]+'\n'+contact[2]:'На карте\n'+map[1]+', '+map[2]))
 link.href=contact?'tel:'+contact[2].replace(/[ ()-]/g,''):text.split('\n')[1]
 link.rel='noreferrer'
 link.onclick=e=>e.stopPropagation()
 el.append(link)
 return true
}

// Keep the original selection in memory only while the dialog is open.
// Each item is sent only after the user confirms that specific preview.
function selectionPanel(dest,files,documents){
 const urls=new Map()
 let selected
 function cleanup(){
  queue.release?.()
  for(const url of urls.values())URL.revokeObjectURL(url)
  urls.clear()
  files.length=0
 }
 function show(file){
  queue.changed=false
  queue.release?.()
  queue.release=null
  selected=file
  if(documents)filePanel(dest,file,queue)
  else editMedia(dest,file,queue)
 }
 const queue={
  sent(){
   const n=files.indexOf(selected)
   files.splice(n,1)
   if(!files.length)return sheet.close()
   show(files[n%files.length])
  },
  mount(root){
   const list=document.createElement('div')
   list.className='selectedMedia'
   for(const [i,file] of files.entries()){
    const thumb=document.createElement('button')
    thumb.type='button'
    thumb.setAttribute('aria-label',file.name)
    thumb.setAttribute('aria-pressed',file===selected)
    if(documents)thumb.textContent=file.name
    else if(file.type.startsWith('video/'))thumb.textContent='▶ '+(i+1)
    else{
     if(!urls.has(file))urls.set(file,URL.createObjectURL(file))
     const img=new Image()
     img.loading='lazy';img.src=urls.get(file)
     thumb.append(img)
    }
    thumb.onclick=()=>{
     if(selected===file||root.querySelector('.deliver')?.disabled)return
     if(queue.changed&&!confirm('Перейти к другому файлу и сбросить правки?'))return
     queue.changed=false
     show(file)
    }
    list.append(thumb)
   }
   root.prepend(list)
   const active=list.querySelector('[aria-pressed=true]')
   list.scrollLeft=active.offsetLeft-list.offsetLeft-list.clientWidth/2
   const btn=root.querySelector('.deliver')
   if(btn)btn.textContent='Отправить '+(documents?'файл':selected.type.startsWith('video/')?'видео':'фото')+' · '+(files.indexOf(selected)+1)+' из '+files.length
  }
 }
 sheet.addEventListener('close',cleanup,{once:true})
 show(files[0])
}
