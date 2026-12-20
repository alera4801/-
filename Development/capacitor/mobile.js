// Use ordinary posts for interoperability with the deployed 0.13 API.
// Keep the raw snapshot intact so WebSocket deltas can be applied repeatedly.
let displayPosts=new Map()
const reactionPosts=new Map()
const outgoing=new Map()
function sendInOrder(body){
 const last=outgoing.get(body.dest)||Promise.resolve()
 const next=last.catch(()=>{}).then(()=>api('post',body))
 outgoing.set(body.dest,next)
 return next.finally(()=>{if(outgoing.get(body.dest)===next)outgoing.delete(body.dest)})
}
function encodeChat(path,body){
 if(path==='post'&&body.replyTo){
  const text='↩ '+body.replyTo+'\n'+body.body
  if(text.length>1600)throw Error('Сократите ответ до 1561 символа')
  body={...body,body:text}
 }
 if(path==='modify'&&body.action==='react'){
  const parent=displayPosts.get(body.id)
  if(!parent||parent.gone)throw Error('Сообщение недоступно')
  const dest=parent.dest===me.id?parent.author:parent.dest
  const prior=reactionPosts.get(parent.id)
  const text='Реакция '+(body.emoji||'—')+' · '+parent.id
  if(prior)body={action:'edit',id:prior,body:text}
  else {path='post';body={dest,body:text}}
 }
 return {path,body}
}
function unpackChat(x){
 const who=x.me.id
 const dialog=p=>p.dest===who?p.author:p.dest
 const ordered=x.posts.slice().sort((a,b)=>Number(a.created)-Number(b.created)||a.id.localeCompare(b.id))
 displayPosts=new Map(ordered.map(p=>[p.id,{...p}]))
 for(const [key,blob] of mediaCache){
  const post=displayPosts.get(key.split(':')[1])
  if(!post||post.gone){mediaCache.delete(key);mediaBytes-=blob.size}
 }
 reactionPosts.clear()
 const votes=new Map()
 for(const p of displayPosts.values()){
  if(p.gone||p.media)continue
  const reply=/^↩ ([a-f0-9-]{36})\n/.exec(p.body)
  if(reply){
   const target=displayPosts.get(reply[1])
   p.replyTo=target&&dialog(target)===dialog(p)?target.id:null
   p.body=p.body.slice(reply[0].length)
   continue
  }
  const match=/^Реакция (❤️|👍|😂|😮|😢|🔥|—) · ([a-f0-9-]{36})$/.exec(p.body)
  if(!match)continue
  const target=displayPosts.get(match[2])
  if(target&&dialog(target)!==dialog(p))continue
  displayPosts.delete(p.id)
  if(!target||target.gone)continue
  if(!votes.has(target.id))votes.set(target.id,new Map())
  votes.get(target.id).set(p.author,match[1])
  if(p.author===who)reactionPosts.set(target.id,p.id)
 }
 for(const [id,byUser] of votes){
  const target=displayPosts.get(id)
  if(!target)continue
  const counts=new Map()
  for(const [author,emoji] of byUser){
   if(emoji==='—')continue
   const r=counts.get(emoji)||{emoji,total:0,mine:false}
   r.total++;if(author===who)r.mine=true
   counts.set(emoji,r)
  }
  target.reactions=[...counts.values()]
 }
 return {...x,posts:[...displayPosts.values()]}
}

function mobileComposer(send,field){
 const footer=field.parentElement,form=footer.closest('form')
 const grid=$('#pearlGrid'),tray=$('#tray'),em=$('#emojiBtn'),photo=$('#paperclip')
 const tabs=document.createElement('div')
 tabs.className='emojiTabs'
 const faces=[...grid.children]
 const stickers=[...tray.children]
 const search=document.createElement('input'),group=document.createElement('select')
 search.type='search';search.placeholder='Поиск эмодзи';search.setAttribute('aria-label',search.placeholder)
 search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search.blur()}}
 group.setAttribute('aria-label','Категория')
 group.add(new Option('Все',''));group.add(new Option('Недавние','recent'))
 const tools=document.createElement('div')
 tools.className='emojiTools';tools.append(search,group)
 let data,rows=[],index=0
 const recent=()=>[...new Set(Array.from(localStorage.volnaRecent?.split('|')||[]).filter(Boolean))]
 function insert(value){
  if(field.value.length+value.length-field.selectionEnd+field.selectionStart>field.maxLength)return
  field.setRangeText(value,field.selectionStart,field.selectionEnd,'end')
  field.dispatchEvent(new Event('input',{bubbles:true}))
  field.scrollTop=field.scrollHeight
  localStorage.volnaRecent=[value,...recent().filter(v=>v!==value)].slice(0,32).join('|')
 }
 function appendPage(){
  const page=document.createDocumentFragment()
  for(const [value,label] of rows.slice(index,index+48)){
   const b=document.createElement('button')
   b.type='button';b.textContent=value;b.setAttribute('aria-label',label)
   b.onclick=()=>insert(value);page.append(b)
  }
  index+=48;grid.append(page)
 }
 function renderEmoji(){
  if(grid.dataset.tab!=='0')return
  const query=search.value.toLowerCase().trim(),category=group.value
  grid.querySelectorAll(':scope>button,:scope>p').forEach(el=>el.remove())
  if(!query&&!category)grid.append(...faces)
  if(!data)return
  const list=category==='recent'?recent().map(v=>data.byValue.get(v)).filter(Boolean):data.entries
  rows=list.filter(([v,label,g,tags])=>
   (!category||category==='recent'||String(g)===category)&&(!query||(v+' '+label+' '+tags).includes(query)))
  index=0;grid.scrollTop=0;appendPage()
  if(!rows.length){
   const note=document.createElement('p')
   note.textContent=category==='recent'?'Пока нет недавних эмодзи':'Ничего не найдено'
   grid.append(note)
  }
 }
 search.oninput=group.onchange=renderEmoji
 grid.onscroll=()=>{
  if(grid.dataset.tab==='0'&&index<rows.length&&grid.scrollHeight-grid.scrollTop-grid.clientHeight<140)appendPage()
 }
 async function loadEmoji(){
  if(data)return
  try{
   const catalog=await emojiCatalog()
   if(data||!grid.isConnected)return
   data=catalog
   for(const g of data.groups)group.add(new Option(g.message,String(g.order)))
   renderEmoji()
  }catch{hint('Не удалось открыть каталог эмодзи')}
 }
 const buttons=['Эмодзи','Стикеры'].map((label,i)=>{
  const btn=document.createElement('button')
  btn.type='button';btn.textContent=label;tabs.append(btn)
  btn.onclick=()=>{
   buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)))
   grid.dataset.tab=String(i);grid.scrollTop=0
   grid.replaceChildren(tabs,...(i?stickers:[tools]))
   if(!i)renderEmoji()
  }
  return btn
 })
 buttons[0].click()
 for(const b of stickers)b.addEventListener('click',closePearls)
 const original=em.onclick
 em.onclick=()=>{original();if(!grid.hidden)loadEmoji();dock()}
 em.setAttribute('aria-label','Эмодзи и стикеры')
 footer.prepend(em)
 field.after(photo)
 $('.pearlRail').remove()
 bindRecordSwitch(footer,form,field)
 send.setAttribute('aria-label','Отправить')
 send.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3l20 9-20 9 2-8 12-1-12-1z"/></svg>'
 const syncButton=()=>{
  send.classList.toggle('emptySend',!field.value.trim())
  field.style.height='auto'
  field.style.height=Math.min(136,field.scrollHeight+2)+'px'
 }
 field.onkeydown=e=>{
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();form.requestSubmit()}
 }
 field.addEventListener('input',syncButton);syncButton()
}

function bindRecordSwitch(footer,form,field){
 const b=document.createElement('button')
 b.type='button';b.className='quickRecord';footer.append(b)
 function select(mode){
  b.dataset.mode=mode
  const label=mode==='voice'?'Голосовое':'Видеокружок'
  b.setAttribute('aria-label',label+'. Касание — сменить режим, удержание — записать')
  b.innerHTML=icon(mode==='voice'?'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3':'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M10 8l6 4-6 4z')
  return label
 }
 select(localStorage.volnaRecording==='video'?'video':'voice')
 function swap(){
  const label=select(b.dataset.mode==='voice'?'video':'voice')
  localStorage.volnaRecording=b.dataset.mode
  hint(label+' · удерживайте для записи')
 }
 b.oncontextmenu=e=>e.preventDefault()
 b.onclick=e=>{if(e.detail===0)swap()}
 b.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||recorderUI)return
  e.preventDefault()
  let session,held=false
  const timer=setTimeout(()=>{
   if(!form.isConnected)return
   held=true;closePearls();field.blur()
   setupRecord(b.dataset.mode,form)
   session=recorderUI
   if(!session)return
   $('.clipRecorder .recToggle').click()
   hint('← Отмена   ·   ↑ Закрепить   ·   Отпустить для отправки')
  },260)
  function stop(){
   clearTimeout(timer)
   window.removeEventListener('pointermove',move,true)
   window.removeEventListener('pointerup',end,true)
   window.removeEventListener('pointercancel',end,true)
   window.removeEventListener('blur',abort)
  }
  function abort(){stop();session?.exit()}
  function move(p){
   if(p.pointerId!==e.pointerId)return
   if(e.clientX-p.clientX>72){abort();hint('Запись отменена')}
   else if(session&&e.clientY-p.clientY>64){stop();hint('Запись закреплена')}
  }
  function end(p){
   if(p.pointerId!==e.pointerId)return
   if(p.type==='pointercancel')return abort()
   stop()
   if(!held)swap()
   else if(session&&session===recorderUI){$('#notice').hidden=true;session.releaseHold()}
  }
  window.addEventListener('pointermove',move,true)
  window.addEventListener('pointerup',end,true)
  window.addEventListener('pointercancel',end,true)
  window.addEventListener('blur',abort)
 }
}

let catalogPromise
function emojiCatalog(){
 return catalogPromise??=fetch('/emoji.json').then(r=>r.json()).then(data=>{
  data.byValue=new Map(data.entries.map(row=>[row[0],row]))
  return data
 }).catch(e=>{catalogPromise=null;throw e})
}
function lowData(){
 const c=navigator.connection
 return !!(c?.saveData||['slow-2g','2g','3g'].includes(c?.effectiveType))
}
async function compressPhoto(canvas){
 const small=lowData(),budget=(small?240:640)*1024
 let blob
 for(const quality of small?[.77,.65,.55]:[.86,.76,.66]){
  blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality))
  if(!blob||blob.size<=budget)break
 }
 return blob
}

// Keep authenticated media in memory only. Limit simultaneous downloads.
const mediaCache=new Map(),pendingMedia=new Map(),waitingMedia=[]
let mediaBytes=0,downloads=0
const mediaLimit=12*1024*1024
function pumpMedia(){
 while(downloads<3&&waitingMedia.length){
  downloads++
  waitingMedia.shift()().finally(()=>{downloads--;pumpMedia()})
 }
}
function mediaBlob(key){
 const hit=mediaCache.get(key)
 if(hit){
  mediaCache.delete(key);mediaCache.set(key,hit)
  return Promise.resolve(hit)
 }
 if(pendingMedia.has(key))return pendingMedia.get(key)
 const job=new Promise((resolve,reject)=>{
  waitingMedia.push(async()=>{
   try{
    const blob=await (await mediaFetch(key)).blob()
    const post=displayPosts.get(key.split(':')[1])
    if(blob.size<=mediaLimit&&post&&!post.gone){
     mediaCache.set(key,blob);mediaBytes+=blob.size
     while(mediaBytes>mediaLimit){
      const oldest=mediaCache.keys().next().value
      mediaBytes-=mediaCache.get(oldest).size;mediaCache.delete(oldest)
     }
    }
    resolve(blob)
   }catch(e){reject(e)}
   finally{pendingMedia.delete(key)}
  })
 })
 pendingMedia.set(key,job);pumpMedia()
 return job
}
