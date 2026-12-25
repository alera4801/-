// Use ordinary posts for interoperability with the deployed 0.13 API.
// Keep the raw snapshot intact so WebSocket deltas can be applied repeatedly.
const stickerCodes=new Map()
const stickerMessages=new Map()
for(const set of extraPacks){
 set.start=pack.length
 for(const item of set.items){
  const index=pack.length
  pack.push(item.src)
  titles.push(set.name+' · '+item.label)
  stickerCodes.set(item.id,index)
  stickerMessages.set(index,'Стикер · '+titles[index]+' ['+item.id+']')
 }
}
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
 if(path==='post'&&stickerMessages.has(body.stamp)){
  body={...body,body:stickerMessages.get(body.stamp),stamp:null}
 }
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
  }
  const sticker=/^Стикер · .+ \[([a-z]+-\d+)\]$/.exec(p.body)
  if(sticker&&p.stamp==null&&stickerCodes.has(sticker[1])){
   p.stamp=stickerCodes.get(sticker[1])
   p.body='Стикер · '+titles[p.stamp]
   continue
  }
  if(reply)continue
  const match=/^Реакция (\S+) · ([a-f0-9-]{36})$/.exec(p.body)
  if(!match||(match[1]!=='—'&&!glassValues.has(match[1])))continue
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

const segments=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ru',{granularity:'grapheme'}):null
const glassPattern=segments?null:new RegExp('('+[...glassValues].sort((a,b)=>b.length-a.length).map(v=>v.replaceAll('*','\\*')).join('|')+')','gu')
function emojiImage(value,label){
 const icon=document.createElement('span')
 icon.className=roundFaces.has(value)?'glassEmoji roundFace':'glassEmoji'
 icon.setAttribute('role','img')
 icon.setAttribute('aria-label',label||value)
 const original=pearls.indexOf(value)
 if(original!==-1&&roundFaces.has(value)){
  icon.innerHTML=pearlFace(original)
  return icon
 }
 const img=new Image()
 img.alt=value
 img.draggable=false
 icon.append(img)
 emojiCatalog().then(data=>{
  const entry=data.byValue.get(value)
  if(!label)icon.setAttribute('aria-label',entry[1])
  img.src='data:image/svg+xml;base64,'+entry[4]
 }).catch(()=>{icon.textContent='◇'})
 return icon
}
const renderedEmojiText=new WeakMap()
function mobileText(el,text,draft=false){
 if(renderedEmojiText.get(el)===text)return
 renderedEmojiText.set(el,text)
 el.textContent=''
 if(!draft&&el.classList.contains('msg')&&sharedLink(el,text))return
 if(!/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(text)){el.textContent=text;return}
 const parts=segments?Array.from(segments.segment(text),x=>x.segment):text.split(glassPattern)
 let count=0,plain=''
 for(const part of parts){
  const value=glassValues.has(part)?part:part+'\uFE0F'
  if(!glassValues.has(value)){plain+=part;continue}
  if(plain){el.append(plain);plain=''}
  const icon=emojiImage(value)
  if(draft){
   // Keep native grapheme advances so the caret and line breaks match the textarea.
   const slot=document.createElement('span')
   slot.className='draftGlyph'
   slot.append(part,icon)
   el.append(slot)
  }else el.append(icon)
  count++
 }
 if(plain)el.append(plain)
 if(count&&count<=3&&el.classList.contains('msg')&&!el.textContent.trim())el.classList.add('bigPearls')
}
const recentEmoji=()=>[...new Set((localStorage.volnaRecent||'').split('|').filter(Boolean))]
function createEmojiPicker(insert){
 const rail=document.createElement('div'),feed=document.createElement('div')
 rail.className='emojiCategories'
 rail.setAttribute('role','group')
 rail.setAttribute('aria-label','Категории эмодзи')
 feed.className='emojiFeed'
 const categories=[
  ['recent','Недавние','M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9M12 7v5l3 2'],
  [0,'Смайлики и эмоции','M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9M8.5 9v1m7-1v1M8 14q4 5 8 0'],
  [1,'Люди и жесты','M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8M4 21v-2c0-7 16-7 16 0v2Z'],
  [3,'Животные и природа','M7 20c-6-2 1-10 5-10s11 8 5 10q-5-2-10 0ZM4 8a1.6 2 0 1 0 .1 0M9 3a1.6 2 0 1 0 .1 0M15 3a1.6 2 0 1 0 .1 0M20 8a1.6 2 0 1 0 .1 0'],
  [4,'Еда и напитки','M12 8C2 3 1 14 7 20q2 2 5 0 3 2 5 0c6-6 5-17-5-12ZM12 8q-1-5-5-5M13 6q0-4 5-4-1 4-5 4Z'],
  [5,'Путешествия и места','M3 13l2-6q.5-2 3-2h8q2.5 0 3 2l2 6v6H3ZM4 12h16M6 15h2m8 0h2M5 19v2m14-2v2'],
  [6,'Занятия','M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9M12 8l4 3-1.5 4.5h-5L8 11ZM12 3v5M8 11l-4-1m12 1 4-1M9.5 15.5 7 19m7.5-3.5L17 19'],
  [7,'Предметы','M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9ZM10 21h4'],
  [8,'Символы','M12 21C-8 9 7-2 12 7c5-9 20 2 0 14Z'],
  [9,'Флаги','M5 22V4c5-4 9 4 15 0v11c-6 4-10-4-15 0']
 ]
 let data,sections=[],activeGroup=-1
 function emojiButton([value,label]){
  const b=document.createElement('button')
  b.type='button';b.setAttribute('aria-label',label)
  b.append(emojiImage(value,label))
  b.onclick=()=>insert(value)
  return b
 }
 function refreshRecent(){
  if(!sections.length)return
  const list=recentEmoji().map(v=>data.byValue.get(v)).filter(Boolean)
  const row=sections[0].querySelector('.emojiBlock')
  row.replaceChildren(...list.map(emojiButton))
  if(!list.length){
   const note=document.createElement('p')
   note.textContent='Здесь появятся выбранные эмодзи'
   row.append(note)
  }
 }
 function trackGroup(){
  if(!sections.length||!feed.clientHeight)return
  let current=0
  for(let i=1;i<sections.length&&sections[i].offsetTop<=feed.scrollTop+3;i++)current=i
  if(current===activeGroup)return
  activeGroup=current
  Array.from(rail.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(current===i)))
  const b=rail.children[current]
  if(b.offsetLeft<rail.scrollLeft||b.offsetLeft+b.offsetWidth>rail.scrollLeft+rail.clientWidth)
   rail.scrollLeft=b.offsetLeft-(rail.clientWidth-b.offsetWidth)/2
 }
 feed.onscroll=trackGroup
 // Reserve each block's height so distant categories are reachable immediately.
 const observer=new IntersectionObserver(records=>{
  for(const {target,isIntersecting} of records){
   if(isIntersecting&&!target.childElementCount)target.append(...target.entries.map(emojiButton))
   else if(!isIntersecting&&!target.contains(document.activeElement))target.replaceChildren()
  }
 },{root:feed,rootMargin:'280px 0px'})
 function buildSections(){
  for(const [key,title,path] of categories){
   const section=document.createElement('section'),heading=document.createElement('h3')
   section.dataset.category=key;heading.textContent=title
   section.append(heading);sections.push(section);feed.append(section)
   const button=document.createElement('button')
   button.type='button';button.setAttribute('aria-label',title);button.title=title
   button.innerHTML=icon(path)
   button.onclick=()=>{
    if(key==='recent')refreshRecent()
    feed.scrollTop=section.offsetTop
    trackGroup()
   }
   rail.append(button)
   const rows=key==='recent'?[]:data.entries.filter(e=>e[2]===key)
   for(let n=0;n<Math.max(1,rows.length);n+=30){
    const block=document.createElement('div')
    block.className='emojiBlock';section.append(block)
    if(key==='recent')continue
    block.entries=rows.slice(n,n+30)
    for(const cols of [5,6])block.style.setProperty('--rows'+cols,Math.ceil(block.entries.length/cols))
    observer.observe(block)
   }
  }
 }
 async function show(){
  const catalog=await emojiCatalog()
  if(!feed.isConnected)return
  if(!data){data=catalog;buildSections()}
  refreshRecent()
  feed.scrollTop=0;rail.scrollLeft=0;trackGroup()
 }
 return {rail,feed,show,dispose:()=>observer.disconnect()}
}

function mobileComposer(send,field){
 const footer=field.parentElement,form=footer.closest('form')
 const grid=$('#pearlGrid'),tray=$('#tray'),em=$('#emojiBtn'),photo=$('#paperclip')
 const tabs=document.createElement('div')
 tabs.className='emojiTabs'
 const stickers=[...tray.children]
 const packs=[{name:'Пузырёк',start:0},...extraPacks]
 const chooser=document.createElement('div')
 chooser.className='stickerPacks'
 chooser.setAttribute('role','group')
 chooser.setAttribute('aria-label','Наборы стикеров')
 let selected=0
 function showPack(index){
  selected=index
  const set=packs[index]
  const end=packs[index+1]?.start??stickers.length
  Array.from(chooser.children).forEach((b,k)=>b.setAttribute('aria-pressed',String(index===k)))
  grid.replaceChildren(tabs,chooser,...stickers.slice(set.start,end))
  grid.scrollTop=0
  dock()
 }
 packs.forEach((set,index)=>{
  const button=document.createElement('button')
  button.type='button';button.textContent=set.name
  button.onclick=()=>showPack(index)
  chooser.append(button)
 })
 function insert(value){
  if(field.value.length+value.length-field.selectionEnd+field.selectionStart>field.maxLength)return
  field.setRangeText(value,field.selectionStart,field.selectionEnd,'end')
  field.dispatchEvent(new Event('input',{bubbles:true}))
  field.scrollTop=field.scrollHeight
  localStorage.volnaRecent=[value,...recentEmoji().filter(v=>v!==value)].slice(0,32).join('|')
 }
 const picker=createEmojiPicker(insert)
 async function showEmoji(){
  grid.replaceChildren(tabs,picker.rail,picker.feed)
  try{await picker.show();dock()}catch{hint('Не удалось открыть каталог эмодзи')}
 }
 const showGifs=gifPicker(grid,tabs,state[active].id)
 const buttons=[['emoji','Эмодзи'],['gif','GIF'],['stickers','Стикеры']].map(([tab,label],i)=>{
  const btn=document.createElement('button')
  btn.type='button';btn.textContent=label;tabs.append(btn)
  btn.onclick=()=>{
   buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)))
   grid.dataset.tab=tab;grid.scrollTop=0
   if(tab==='gif')showGifs()
   else if(tab==='stickers')showPack(selected)
   else if(!grid.hidden)showEmoji()
   dock()
  }
  return btn
 })
 buttons[0].click()
 for(const b of stickers)b.addEventListener('click',closePearls)
 const original=em.onclick
 em.onclick=()=>{
  original()
  if(!grid.hidden&&grid.dataset.tab==='emoji')showEmoji()
  if(!grid.hidden&&grid.dataset.tab==='gif')showGifs()
  dock()
 }
 em.setAttribute('aria-label','Эмодзи, GIF и стикеры')
 footer.prepend(em)
 field.after(photo)
 bindAttachments(photo,state[active].id)
 $('.pearlRail').remove()
 bindVoice(send,field)
 const editor=document.createElement('div'),mirror=document.createElement('div')
 editor.className='draftEditor'
 mirror.className='draftMirror'
 mirror.setAttribute('aria-hidden','true')
 field.before(editor)
 editor.append(field,mirror)
 const scrollDraft=()=>{mirror.scrollTop=field.scrollTop;mirror.scrollLeft=field.scrollLeft}
 field.addEventListener('scroll',scrollDraft)
 // Keep the original three SVG circles. launch() animates each one on submit.
 const syncButton=()=>{
  const ready=!!field.value.trim()
  if(ready)closeFan()
  send.classList.toggle('emptySend',!ready)
  send.setAttribute('aria-label',ready?'Отправить сообщение':'Выбрать голосовое или видеокружок')
  field.style.height='auto'
  field.style.height=Math.min(136,field.scrollHeight)+'px'
  mobileText(mirror,field.value,true)
  editor.classList.toggle('withEmoji',!!mirror.querySelector('.draftGlyph'))
  scrollDraft()
 }
 field.onkeydown=e=>{
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();form.requestSubmit()}
 }
 field.addEventListener('input',syncButton);syncButton()
}

let catalogPromise
function emojiCatalog(){
 return catalogPromise??=fetch('/emoji.json').then(r=>r.json()).then(data=>{
  data.entries.forEach((row,i)=>{
   const original=pearls.indexOf(row[0])
   if(original!==-1)row[3]+=' '+pearlNames[original].toLowerCase()
   row.push(data.images[i])
  })
  delete data.images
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

// Move a prepainted crest on the compositor instead of redrawing the screen each frame.
function tideEntrance(){
 const cover=$('#tide')
 if(!cover)return entrance()
 if(reduced.matches||active>=0||!cover.animate){cover.remove();return}
 const band=document.createElement('div')
 band.className='crest'
 const wave=x=>65+31*Math.sin(x/79)+8*Math.sin(x/39)
 let line='M0 65',foam=''
 for(let x=5;x<=900;x+=5)line+='L'+x+' '+wave(x)
 for(let k=0;k<53;k++){
  const x=k*71%897
  foam+='<circle cx="'+x+'" cy="'+(wave(x)-7-k*47%45)+'" r="'+(1+k%4*.55)+'"/>'
 }
 band.innerHTML='<svg viewBox="0 0 897 160" preserveAspectRatio="none" fill="none">'+
  '<path d="'+line+'V0H0Z" fill="#081923"/>'+
  '<path d="'+line+'" stroke="#33ffed22" stroke-width="15"/>'+
  '<path d="'+line+'" stroke="#5bfadd88" stroke-width="6"/>'+
  '<path d="'+line+'" stroke="#ccfff9" stroke-width="1.6"/>'+
  '<g stroke="#a1ffef88" stroke-width=".9">'+foam+'</g></svg>'
 cover.append(band)
 const options={duration:380,fill:'both'}
 const frames=Array.from({length:25},(_,i)=>{
  const t=i/24
  return 1-(1-t)**2.1*(1+1.6*t)
 })
 const slide=(el,transform)=>el.animate(frames.map(p=>({transform:transform(p)})),options)
 const motions=[
  slide(cover,p=>'translateY('+(-114*p)+'%)'),
  slide(band.firstChild,p=>'translateX('+(-53*p)+'%)'),
  slide(rootView,p=>'translateY('+(58*(1-p))+'%)')
 ]
 function finish(){
  window.removeEventListener('hashchange',finish)
  cover.remove()
  for(const a of motions)a.cancel()
 }
 window.addEventListener('hashchange',finish)
 motions[0].onfinish=finish
}

const defaultQuick=['❤️','👍','😂','😮','🔥']
const quickKey=()=> 'volna.quick.'+me.id
function validQuick(values){
 return Array.isArray(values)&&values.length===5&&new Set(values).size===5&&values.every(v=>glassValues.has(v))
}
let quickPrefs
function storeQuick(values,emoji){
 const prefs={values:[...values],emoji}
 const data=JSON.stringify(prefs)
 localStorage.setItem(quickKey()+'.prefs',data)
 quickPrefs=prefs
 window.VolnaQuick?.postMessage(JSON.stringify({id:me.id,data}))
}
function restoreQuick(){
 if(quickPrefs)return
 let prefs,legacy
 try{
  prefs=JSON.parse(localStorage.getItem(quickKey()+'.prefs'))
  legacy=JSON.parse(localStorage.getItem(quickKey()))
 }catch{}
 const values=validQuick(legacy)?legacy:defaultQuick
 quickPrefs=validQuick(prefs?.values)&&prefs.values.includes(prefs.emoji)?prefs:{values,emoji:values[doubleSlot(values)]}
 if(!window.VolnaQuick)return
 const initial=quickPrefs
 VolnaQuick.onmessage=event=>{
  if(quickPrefs!==initial)return
  try{
   if(!event.data){
    if(prefs||validQuick(legacy))storeQuick(initial.values,initial.emoji)
    return
   }
   const shared=JSON.parse(event.data)
   if(!validQuick(shared?.values)||!shared.values.includes(shared.emoji))return
   quickPrefs=shared
   localStorage.setItem(quickKey()+'.prefs',event.data)
  }catch{}
 }
 VolnaQuick.postMessage(JSON.stringify({id:me.id}))
}
function quickReactions(){
 restoreQuick()
 return [...quickPrefs.values]
}
function addQuickSettings(){
 const button=document.createElement('button')
 button.id='quickSettings'
 button.innerHTML=icon('M12 21C-8 9 7-2 12 7c5-9 20 2 0 14Z')+'<span>Быстрые реакции</span>'
 button.onclick=editQuickReactions
 $('#tone').before(button)
}
function doubleSlot(values){
 try{
  const saved=localStorage.getItem(quickKey()+'.double')
  if(/^[0-4]$/.test(saved))return Number(saved)
 }catch{}
 return Math.max(0,values.indexOf('👍'))
}
function editQuickReactions(){
 const values=quickReactions()
 let slot=values.indexOf(quickPrefs.emoji)
 panel('Быстрые реакции','<div class="quickEditor"><p>Выберите реакцию для двойного тапа. Эмодзи в выделенной ячейке можно заменить ниже.</p><div class="quickSlots"></div><div id="doubleChoice" role="status"></div><div class="quickButtons"><button id="quickReset">Сбросить</button><button id="quickSave">Сохранить</button></div></div>')
 sheet.scrollTop=0
 const slots=sheet.querySelector('.quickSlots')
 const choice=$('#doubleChoice')

 function draw(){
  choice.replaceChildren(emojiImage(values[slot]),'На двойной тап')

  slots.replaceChildren(...values.map((v,i)=>{
   const button=document.createElement('button')
   button.append(emojiImage(v))
   button.setAttribute('aria-pressed',String(slot===i))
   button.classList.toggle('doubleSlot',slot===i)
   button.setAttribute('aria-label','Реакция '+(i+1)+' '+v+(slot===i?' · двойной тап':''))
   button.onclick=()=>{slot=i;draw();slots.children[i].focus({preventScroll:true})}
   return button
  }))
 }
 const picker=createEmojiPicker(value=>{
  const other=values.indexOf(value)
  if(other>=0)values[other]=values[slot]
  values[slot]=value
  draw()
 })
 slots.after(picker.rail,picker.feed)
 draw()
 picker.show().catch(()=>hint('Не удалось открыть каталог эмодзи'))
 sheet.addEventListener('close',picker.dispose,{once:true})
 $('#quickReset').onclick=()=>{values.splice(0,5,...defaultQuick);slot=values.indexOf('👍');draw()}
 $('#quickSave').onclick=()=>{
  try{storeQuick(values,values[slot])}catch{return hint('Не удалось сохранить реакции')}
  picker.dispose()
  sheet.removeEventListener('close',picker.dispose)
  menu()
 }
}

// Hold the single tap until the second tap can be distinguished from it.
// Keyboard activation and explicit media controls bypass the gesture.
let pendingTap=null
const reacting=new Set()
function clearMessageTap(){
 clearTimeout(pendingTap?.timer)
 pendingTap=null
}
async function doubleReaction(row){
 const id=row.dataset.message,post=displayPosts.get(id)
 if(!post||post.gone||reacting.has(id))return
 restoreQuick()
 const emoji=quickPrefs.emoji
 if(!reduced.matches){
  const badge=emojiImage(emoji),r=row.getBoundingClientRect()
  badge.classList.add('tapFeedback')
  badge.style.left=(r.left+r.width/2)+'px'
  badge.style.top=Math.max(48,r.top+r.height/2)+'px'
  badge.setAttribute('aria-hidden','true')
  document.body.append(badge)
  badge.animate([
   {transform:'translate(-50%,-30%) scale(.45)',opacity:0},
   {transform:'translate(-50%,-75%) scale(1.12)',opacity:1,offset:.35},
   {transform:'translate(-50%,-135%) scale(.85)',opacity:0}
  ],{duration:510,easing:'ease-out'}).onfinish=()=>badge.remove()
 }
 if(post.reactions?.some(r=>r.mine&&r.emoji===emoji))return
 reacting.add(id)
 try{
  await api('modify',{id,action:'react',emoji})
  if(!live)await sync()
 }catch(e){error(e)}finally{reacting.delete(id)}
}
for(const event of ['pointercancel','contextmenu','scroll'])box.addEventListener(event,clearMessageTap,{passive:true})
window.addEventListener('hashchange',clearMessageTap)
box.addEventListener('click',e=>{
 const row=e.target.closest('[data-message]')
 if(!row||!e.detail||e.button!==0||sheet.open||active<0||drag?.locked||performance.now()<blockedTap||
    row.classList.contains('recalled')||e.target.closest('.quote,a,input,video,audio,[data-message] button:not(.viewPhoto)')){
  clearMessageTap()
  return
 }
 const prior=pendingTap,chat=active,photo=e.target.closest('.viewPhoto')
 clearMessageTap()
 e.stopImmediatePropagation()
 e.preventDefault()
 if(prior&&prior.id===row.dataset.message&&prior.chat===chat&&Math.hypot(e.clientX-prior.x,e.clientY-prior.y)<48){
  doubleReaction(row)
  return
 }
 const id=row.dataset.message
 pendingTap={chat,id,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
  pendingTap=null
  if(active!==chat||sheet.open||drag?.locked||performance.now()<blockedTap)return
  if(photo?.isConnected)photo.click()
  else if(renderedText.has(id))openText(renderedText.get(id))
 },300)}
},true)
