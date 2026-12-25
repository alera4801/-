// Public SFW reaction library. Queries are matched locally, never send chat data.
const gifTopics={
 happy:'Радость счастье весело ура',wave:'Привет пока машу',hug:'Объятия обнять обнимаю',laugh:'Смех смешно ха лол',
 shocked:'Шок удивление вау',cry:'Грусть плач слезы',kiss:'Поцелуй любовь целую',dance:'Танцы танец праздник',
 clap:'Аплодисменты браво спасибо',blush:'Смущение краснею',sleep:'Сон сплю ночь',think:'Думаю мысли',
 confused:'Недоумение что',smile:'Улыбка радость',wink:'Подмигивание привет',facepalm:'Фейспалм стыд',
 highfive:'Дай пять класс',shrug:'Не знаю',bored:'Скука жду',sip:'Чай кофе',cuddle:'Нежность любовь',angry:'Злость гнев'
}
const gifSource='/_gif/'
function validGifURL(url){
 return typeof url==='string'&&/^https:\/\/nekos\.best\/api\/v2\/[a-z]+\/[a-zA-Z0-9_-]+\.gif$/.test(url)
}
function localGif(url){
 if(!validGifURL(url))throw Error('Неверный адрес GIF')
 return gifSource+url.slice('https://nekos.best/api/v2/'.length)
}
async function gifFetch(url){
 const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(16000)})
 if(!r.ok)throw Error('Каталог GIF временно недоступен')
 return r
}
function gifPicker(grid,tabs,dest){
 const panel=document.createElement('div')
 panel.className='gifLibrary'
 panel.innerHTML='<div class="gifSearch">'+icon('M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21')+'<input type="search" placeholder="Поиск по эмоциям" aria-label="Поиск GIF" autocomplete="off"><span>Nekos.best</span></div><div class="gifGroups"></div><div class="gifTiles"></div>'
 const search=panel.querySelector('input'),groups=panel.children[1],tiles=panel.children[2]
 const key='volna.gif.recent.'+me.id
 let topic='mix',sending=false,revision=0,timer
 const cache=new Map()
 function recent(){
  try{return JSON.parse(localStorage.getItem(key)||'[]').filter(g=>validGifURL(g.url)&&Object.hasOwn(gifTopics,g.topic))}
  catch{return []}
 }
 function choose(id){
  clearTimeout(timer);topic=id;search.value='';draw()
 }
 function categories(){
  const labels=[['mix','Подборка'],...(recent().length?[['recent','Недавние']]:[]),...Object.entries(gifTopics).map(([k,v])=>[k,k==='highfive'?'Дай пять':k==='shrug'?'Не знаю':v.split(' ')[0]])]
  groups.replaceChildren(...labels.map(([id,label])=>{
   const b=document.createElement('button')
   b.type='button';b.textContent=label;b.setAttribute('aria-pressed',String(id===topic))
   b.onclick=()=>choose(id)
   return b
  }))
  const selected=groups.querySelector('[aria-pressed=true]')
  if(selected)groups.scrollLeft=Math.max(0,selected.offsetLeft-groups.offsetLeft-30)
 }
 function tile(g){
  const button=document.createElement('button'),img=new Image()
  const label=gifTopics[g.topic].split(' ')[0]
  button.type='button';button.setAttribute('aria-label','Отправить GIF · '+label)
  img.alt=label;img.loading='lazy';img.crossOrigin='anonymous';img.referrerPolicy='no-referrer'
  img.onload=()=>button.classList.add('loaded')
  img.onerror=()=>{button.classList.add('loaded');button.textContent='Повторить';button.onclick=()=>button.replaceWith(tile(g))}
  img.src=localGif(g.url)
  button.append(img)
  button.onclick=async()=>{
   if(sending||state[active]?.id!==dest)return
   sending=true;button.classList.add('sending')
   try{
    const blob=await (await gifFetch(localGif(g.url))).blob()
    if(!await validGifFile(blob))throw Error('Не удалось открыть GIF')
    if(!button.isConnected||grid.hidden||state[active]?.id!==dest)return
    const file=new File([blob],'GIF · '+label+'.gif',{type:'image/gif'})
    await mediaFetch(['put',crypto.randomUUID(),dest,'file','bin',1,0].join(':'),fileEnvelope(file))
    try{localStorage.setItem(key,JSON.stringify([g,...recent().filter(r=>r.url!==g.url)].slice(0,20)))}catch{}
    if(state[active]?.id===dest&&panel.isConnected){closePearls();bubblePop()}
    if(!live)await sync()
    if(state[active]?.id===dest)box.scrollTop=box.scrollHeight
   }catch(e){error(e)}
   finally{sending=false;button.classList.remove('sending')}
  }
  return button
 }
 async function draw(more=false){
  const seq=++revision
  categories()
  const previous=more?cache.get(topic)||[]:[]
  if(!more){tiles.scrollTop=0;tiles.replaceChildren()}
  tiles.querySelector('.gifMore')?.remove()
  const status=document.createElement('button')
  status.type='button';status.className='gifMore';status.textContent='Загружаем GIF…';status.disabled=true
  tiles.append(status)
  if(!topic){status.textContent='Попробуйте «привет», «обнять» или «смех»';return}
  let list=topic==='recent'?recent():cache.get(topic)
  if(!list||more){
   const keys=topic==='mix'?['happy','wave','hug','shocked']:[topic]
   const jobs=await Promise.allSettled(keys.map(async k=>{
    const response=await gifFetch(gifSource+k+'?amount='+(keys.length>1?2:8))
    return (await response.json()).results.filter(g=>validGifURL(g.url)).map(g=>({topic:k,url:g.url}))
   }))
   if(seq!==revision)return
   const fresh=jobs.flatMap(j=>j.status==='fulfilled'?j.value:[])
   if(!fresh.length){
    status.disabled=false;status.textContent='Не удалось загрузить GIF · Повторить'
    status.onclick=()=>draw(more);return
   }
   list=[...new Map([...previous,...fresh].map(g=>[g.url,g])).values()]
   cache.set(topic,list)
  }
  if(seq!==revision)return
  for(const g of list.slice(previous.length))tiles.insertBefore(tile(g),status)
  if(topic==='recent')status.remove()
  else{status.disabled=false;status.textContent='Ещё GIF';status.onclick=()=>draw(true)}
 }
 search.oninput=()=>{
  clearTimeout(timer)
  const q=search.value.toLowerCase().trim().replaceAll('ё','е')
  topic=!q?'mix':Object.keys(gifTopics).find(k=>k===q||gifTopics[k].toLowerCase().includes(q))||''
  timer=setTimeout(()=>draw(),250)
 }
 search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search.blur()}}
 return ()=>{grid.replaceChildren(tabs,panel);draw()}
}
async function validGifFile(blob){
 if(blob.size<14||blob.size>12582912)return false
 const bytes=new DataView(await blob.slice(0,10).arrayBuffer())
 const w=bytes.getUint16(6,true),h=bytes.getUint16(8,true)
 return /^GIF8[79]a$/.test(await blob.slice(0,6).text())&&w>0&&h>0&&w*h<=4194304
}
