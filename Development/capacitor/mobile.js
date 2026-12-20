// Use ordinary posts for interoperability with the deployed 0.13 API.
// Keep the raw snapshot intact so WebSocket deltas can be applied repeatedly.
let displayPosts=new Map()
const reactionPosts=new Map()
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
 displayPosts=new Map(x.posts.map(p=>[p.id,{...p}]))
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
 const standard=Array.from('😀😃😄😁😆😅🤣😊😇🙂😉😍🥰😘😋😜🤔🤭🥹😮😢😭😡👍👎👏🙌🙏🤝💪🔥💙💚💜💛💕🌊🐬🐳🐠🫧🌸🌞🎉🎁✨💯✅')
 const emoji=standard.map(value=>{
  const b=document.createElement('button')
  b.type='button';b.textContent=value
  b.onclick=()=>{
   if(field.value.length+value.length-field.selectionEnd+field.selectionStart>field.maxLength)return
   field.setRangeText(value,field.selectionStart,field.selectionEnd,'end')
   field.dispatchEvent(new Event('input',{bubbles:true}))
   field.scrollLeft=field.scrollWidth
  }
  return b
 })
 const items=[emoji,faces,[...tray.children]]
 const buttons=['Эмодзи','Волна','Стикеры'].map((label,i)=>{
  const btn=document.createElement('button')
  btn.type='button';btn.textContent=label;tabs.append(btn)
  btn.onclick=()=>{
   buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)))
   grid.replaceChildren(tabs,...items[i]);grid.dataset.tab=String(i);grid.scrollTop=0
  }
  return btn
 })
 buttons[0].click()
 for(const b of items[2])b.addEventListener('click',closePearls)
 const original=em.onclick
 em.onclick=()=>{original();dock()}
 em.setAttribute('aria-label','Эмодзи и стикеры')
 footer.prepend(em)
 field.after(photo)
 $('.pearlRail').remove()
 const rec=(mode,label)=>{
  const b=document.createElement('button')
  b.type='button';b.className='quickRecord';b.dataset.mode=mode
  b.setAttribute('aria-label',label);b.innerHTML=clipIcon(mode,true)
  b.onclick=()=>{
   if(recorderUI)return
   closePearls();field.blur();setupRecord(mode,form)
   $('.clipRecorder .recToggle')?.click()
  }
  footer.append(b)
 }
 rec('voice','Голосовое сообщение');rec('video','Видеокружок')
 send.setAttribute('aria-label','Отправить')
 send.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3l20 9-20 9 2-8 12-1-12-1z"/></svg>'
 const syncButton=()=>send.classList.toggle('emptySend',!field.value.trim())
 field.addEventListener('input',syncButton);syncButton()
}
