const directory=new Map(),portraitCache=new Map(),fetching=new Set()
function initials(name){
 return name.trim().split(/\s+/).slice(0,2).map(p=>Array.from(p)[0]).join('').toUpperCase()
}
function badge(id){
 const connected=live&&online.has(id)
 return '<span class="presenceDot '+(connected?'isHere':'')+'" role="img" aria-label="'+(!live?'Статус неизвестен':connected?'В сети':'Не в сети')+'"></span>'
}
function portrait(u,withBadge=true){
 const photo=portraitCache.get(u.avatar)
 return '<span class="pic face" data-person="'+u.id+'">'+(photo?'<img alt="" src="'+photo+'">':safeName(initials(u.name)))+(withBadge?badge(u.id):'')+'</span>'
}
function drawPortraits(){
 for(const el of document.querySelectorAll('main:not([inert]) .face[data-person]')){
  const u=directory.get(el.dataset.person)
  if(!u)continue
  const dot=el.querySelector('.presenceDot')
  if(dot){
   const here=live&&online.has(u.id)
   dot.classList.toggle('isHere',here)
   dot.setAttribute('aria-label',!live?'Статус неизвестен':here?'В сети':'Не в сети')
  }
  if(!u.avatar||el.querySelector('img'))continue
  const key=u.avatar
  if(portraitCache.has(key)){
   el.replaceChildren()
   const img=new Image();img.alt='';img.src=portraitCache.get(key);el.append(img)
   if(dot)el.append(dot)
  }else if(!fetching.has(key)){
   fetching.add(key)
   api('me',{action:'photo',id:u.id}).then(r=>{
    if(directory.get(u.id)?.avatar!==key||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(r.photo))return
    portraitCache.set(key,r.photo);drawPortraits()
   }).catch(()=>{}).finally(()=>fetching.delete(key))
  }
 }
}
function updateDirectory(x){
 for(const u of x.people){
  const prev=directory.get(u.id)
  if(prev?.avatar&&prev.avatar!==u.avatar)portraitCache.delete(prev.avatar)
  directory.set(u.id,u)
  const i=state.findIndex(s=>s.id===u.id)
  if(i>=0){
   data[i][0]=u.name
   if(active===i&&(u.name!==prev?.name||u.avatar!==prev?.avatar)){
    nav.querySelector('.mid b').textContent=u.name
    nav.querySelector('.pic').outerHTML=portrait(u)
    drawPortraits()
   }
  }
 }
}
function showIdentity(){
 $('#account').textContent=me.name
 $('#profileTag').textContent=me.username?'@'+me.username:''
 $('#profileTag').hidden=!me.username
 $('#profileFace').innerHTML=portrait(me,false)
 $('#editProfile').onclick=editProfile
 drawPortraits()
}
async function smallPhoto(file){
 if(!file?.type.startsWith('image/')||file.size>20*1024*1024)throw Error('Выберите изображение до 20 МБ')
 const img=new Image(),url=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(file)})
 try{
  img.src=url;await img.decode()
  const w=img.naturalWidth,h=img.naturalHeight,d=Math.min(w,h)
  if(!d)throw Error()
  const c=document.createElement('canvas')
  for(const size of [160,128,96]){
   c.width=c.height=size
   const ctx=c.getContext('2d')
   ctx.fillStyle='#153644';ctx.fillRect(0,0,size,size)
   ctx.imageSmoothingQuality='high'
   ctx.drawImage(img,(w-d)/2,(h-d)/2,d,d,0,0,size,size)
   for(const quality of [.86,.73,.6,.48]){
    const photo=c.toDataURL('image/jpeg',quality)
    if(photo.length<=10800)return photo
   }
  }
 }finally{img.removeAttribute("src")}
 throw Error('Выберите другое фото')
}
function editProfile(){
 const camera='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 6h3l2-3h6l2 3h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2Z"/><circle cx="12" cy="12.5" r="4"/></svg>'
 panel('Редактировать профиль','<form id="profileForm"><div class="photoArea"><button type="button" id="selectPhoto" aria-label="Выбрать фото"><span id="photoPlace"></span><span class="camera">'+camera+'</span></button><input type="file" id="photoFile" accept="image/*" hidden><div class="photoControls"><button type="button" id="changePhoto">Выбрать фото</button><button type="button" id="removePhoto">Удалить фото</button></div></div><label for="profileName">Имя</label><input id="profileName" maxlength="32" autocomplete="off" required><div class="formNote" id="loginHint"></div><label for="profileUsername">Имя пользователя</label><div class="atField"><span aria-hidden="true">@</span><input id="profileUsername" placeholder="username" maxlength="33" autocapitalize="none" autocomplete="off" spellcheck="false" aria-describedby="usernameHint"></div><div class="formNote" id="usernameHint">Необязательно. От 5 до 32 символов. Начните с латинской буквы, дальше можно использовать цифры и _.</div><div id="saveError" role="alert"></div><button id="saveProfile">Сохранить</button></form>')
 const form=$('#profileForm'),name=$('#profileName'),tag=$('#profileUsername'),picker=$('#photoFile'),save=$('#saveProfile'),problem=$('#saveError')
 let photo
 name.value=me.name;tag.value=me.username||''
 $('#loginHint').textContent='Имя для входа останется прежним: '+(me.login||me.name)
 tag.oninput=()=>{tag.value=tag.value.replace(/^@+/,'');problem.textContent=''}
 function show(){
  $('#photoPlace').innerHTML=photo===undefined?portrait(me,false):photo?'<span class="pic face"><img src="'+photo+'" alt=""></span>':'<span class="pic face">'+safeName(initials(name.value||me.name))+'</span>'
  $('#removePhoto').hidden=!(photo===undefined?me.avatar:photo)
  $('#changePhoto').textContent=$('#removePhoto').hidden?'Выбрать фото':'Заменить фото'
  drawPortraits()
 }
 show()
 $('#changePhoto').onclick=$('#selectPhoto').onclick=()=>picker.click()
 $('#removePhoto').onclick=()=>{photo='';show()}
 picker.onchange=async()=>{
  if(!picker.files.length)return
  save.disabled=true;problem.textContent=''
  try{photo=await smallPhoto(picker.files[0]);if(form.isConnected)show()}
  catch{problem.textContent='Не удалось открыть фото. Выберите JPG или PNG до 20 МБ.'}
  finally{save.disabled=false;picker.value=''}
 }
 form.onsubmit=async e=>{
  e.preventDefault();if(save.disabled)return
  save.disabled=true;problem.textContent=''
  try{
   const fresh=await api('me',{action:'saveProfile',name:name.value,username:tag.value,photo})
   if(!fresh.id)throw Error('Обновите сервер для сохранения профиля')
   if(photo)portraitCache.set(fresh.avatar,photo)
   me={...me,...fresh};directory.set(me.id,me)
   if(form.isConnected&&sheet.open){menu();hint('Профиль сохранён')}
   if(!live)sync()
  }catch(err){problem.textContent=err.message;save.disabled=false}
 }
}

function bindContact(){
 if(active<0||kind(active))return
 const button=nav.querySelector('.mid')
 button.setAttribute('role','button')
 button.tabIndex=0
 button.setAttribute('aria-label','Профиль собеседника')
 button.onclick=()=>{
  const u=directory.get(state[active].id)
  panel('Профиль','<div id="identity"><span id="profileFace"></span><div><p id="account"></p><p id="profileTag"></p><p id="role"></p></div></div>')
  $('#profileFace').innerHTML=portrait(u)
  $('#account').textContent=u.name
  $('#profileTag').textContent=u.username?'@'+u.username:''
  $('#profileTag').hidden=!u.username
  $('#role').textContent=!live?'Статус неизвестен':online.has(u.id)?'В сети':'Не в сети'
  drawPortraits()
 }
 button.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();button.click()}}
}
