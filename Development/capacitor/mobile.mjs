import {neon} from './neon.mjs'
import {silhouettes} from './silhouettes.mjs'
import {stickerPacks} from './sticker-packs.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const source='../pearl/web/'
const version=readFileSync('android/app/build.gradle','utf8').match(/versionName\s+"([^"]+)"/)[1]
const files=['index.html','app.js','style.css','rooms.js','rooms.html']
const output='android/app/src/main/assets/mobile'
mkdirSync(output,{recursive:true})
const dataFile=name=>readFileSync('node_modules/emojibase-data/'+name,'utf8')
const groups=JSON.parse(dataFile('ru/messages.json')).groups.filter(g=>g.order!==2)
const emojiSource=JSON.parse(dataFile('ru/data.json')).filter(e=>e.group!=null&&e.group!==2)
const glass=JSON.parse(readFileSync('../../Assets/Emoji/VolnaLine/graphics.json','utf8'))
Object.assign(glass,silhouettes)
// Only the simple facial expressions need the shared round head.
const roundFaces=emojiSource.filter(e=>e.group===0&&e.order<=113&&e.emoji!=='🫠').map(e=>e.emoji)
// The melting face owns its rim, including the trailing drops.
glass['🫠']=readFileSync('../../Assets/Emoji/VolnaLine/melting.svg','utf8')
for(const {emoji,group,subgroup} of emojiSource){
  if(!glass[emoji])throw Error('Missing VolnaGlass glyph: '+emoji)
  glass[emoji]=glass[emoji].replaceAll('#fff0cf','#deffff').replaceAll('#0f5065','#28bccd')
  if(!roundFaces.includes(emoji)&&!silhouettes[emoji]&&emoji!=='🫠'){
    glass[emoji]=neon(glass[emoji],{group,subgroup,emoji})
  }
}
const rim='data:image/svg+xml;base64,'+readFileSync('../../Assets/Emoji/VolnaLine/rim.svg').toString('base64')
const mobileCSS=readFileSync('mobile.css','utf8').replace('VOLNA_RIM',rim)+readFileSync('attachments.css','utf8')+readFileSync('studio.css','utf8')
const entries=emojiSource
  .sort((a,b)=>a.order-b.order)
  .map(e=>[e.emoji,e.label,e.group,(e.tags||[]).join(' ')])
writeFileSync(output+'/emoji.json',JSON.stringify({groups,entries,images:entries.map(([v])=>Buffer.from(glass[v]).toString('base64')),artwork:'Volna · adapted from OpenMoji 17.0.0 (https://openmoji.org), CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)',license:dataFile('LICENSE')}))
for(const name of files){
  let text=readFileSync(source+name,'utf8').replaceAll('\r\n','\n')
  if(name==='rooms.js'||name==='app.js'){
    text=text.replaceAll('await fetch(', 'await routeFetch(')
      .replace('routeFetch(endpoint,{method:', 'routeFetch(endpoint,{signal:AbortSignal.timeout(6500),method:')
      .replace('ws.onerror=ws.onclose=lost', 'ws.onerror=ws.onclose=()=>{if(socket===ws)routeFailure();lost()}')
      .replace('deadline=setTimeout(lost,ms)', 'deadline=setTimeout(()=>{if(socket===ws)routeFailure();lost()},ms)')
    if(name==='app.js')text=text.replace('\nrender().catch(error)\n',`
async function openLogin(){
 try{await render();if(!document.querySelector("#auth").hidden)document.querySelector("#waveLogin")?.remove()}
 catch(e){
  document.querySelector("#waveLogin")?.remove()
  error(e)
  if(e.name==='TypeError'||e.name==='TimeoutError'||e.routeOffline){
   $('#status').textContent='Нет связи. Пробуем подключиться…'
   setTimeout(()=>{if($('#auth').hidden&&$('#profile').hidden)openLogin()},2500)
  }
 }
}
openLogin()
`)
    text+='\n'+readFileSync('route-events.js','utf8')
  }
  if(name==='rooms.js'){
    text=text.replace('me=x.me;updateDirectory(x)','me=x.me;restoreQuick();updateDirectory(x)').replace('function applySnapshot(x){','function applySnapshot(x){\n x=unpackChat(x)')
      .replace('async function api(path,body={}){','async function api(path,body={}){\n ;({path,body}=encodeChat(path,body))')
      .replace('if(!legacy)img.className=', 'if(!legacy&&id<extraPacks[0].start)img.className=')
      .replace('bindVoice(sendBtn,field);','mobileComposer(sendBtn,field);')
      .replaceAll('footer input','footer textarea')
      .replace('<input maxlength="1600" autocomplete="off" placeholder="Сообщение" enterkeyhint="send">','<textarea rows="1" maxlength="1600" aria-label="Сообщение" placeholder="Сообщение" enterkeyhint="enter"></textarea>')
      .replace("await api('post',{dest,body,stamp,replyTo:target?.id})","await sendInOrder({dest,body,stamp,replyTo:target?.id})")
      .replace('row.append(options)', "const controls=row.querySelector('.soundSeek')||row;controls.append(options)")
      .replace(' el.append(tm)\n return el', " const metadata=el.querySelector('.soundSeek')||el;metadata.append(tm)\n return el")
      .replace('const post=posts.get(m[8])','const post=displayPosts.get(m[8])')
      .replace('const parent=posts.get(post?.replyTo)','const parent=displayPosts.get(post?.replyTo)')
      .replace('const source=posts.get(m[8])','const source=displayPosts.get(m[8])')
      .replace('connect()\nsetInterval','sync();connect()\nsetInterval')
      .replace("waiting:'Подключение…'","waiting:video?'Включаем камеру…':'Включаем микрофон…'")
      .replace('1600/Math.max(im.naturalWidth','(lowData()?1080:1600)/Math.max(im.naturalWidth')
      .replace("const blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.85))","const blob=await compressPhoto(c)")
      .replace('getUserMedia({audio:true})','getUserMedia({audio:{channelCount:{ideal:1},noiseSuppression:true,echoCancellation:true}})')
      .replace('audioBitsPerSecond:48000','audioBitsPerSecond:lowData()?24000:40000')
      .replace('videoBitsPerSecond:750000','videoBitsPerSecond:lowData()?340000:640000')
      .replace('canvas.captureStream(24)','canvas.captureStream(lowData()?16:24)')
      .replace('canvas.height=384','canvas.height=lowData()?320:384')
      .replace('0,0,384,384','0,0,canvas.width,canvas.height')
      .replace(/ if\(video\)\{\n  obs=new IntersectionObserver[\s\S]*?obs.observe\(row\)\n \}/,`
 let nearby=false
 function releaseIdle(){
  if(nearby||!el.paused||loading||disposed)return
  if(cover){el.removeAttribute('poster');URL.revokeObjectURL(cover);cover=null}
  if(url){
   position=el.ended?0:el.currentTime
   el.removeAttribute('src');el.load();URL.revokeObjectURL(url);url=null
  }
 }
 obs=new IntersectionObserver(entries=>{
  nearby=entries.at(-1).isIntersecting
  if(!nearby)return releaseIdle()
  if(video&&!cover)mediaBlob('cover:'+id).then(blob=>{
   if(nearby&&!cover&&!disposed)el.poster=cover=URL.createObjectURL(blob)
  }).catch(()=>{})
 },{root:box,rootMargin:'200px'})
 obs.observe(row)
 el.addEventListener('pause',releaseIdle)`)
      .replaceAll("await (await mediaFetch('get:'+id)).blob()","await mediaBlob('get:'+id)")
      .replace("if(done||loading||url)return","if(done||loading||url||!near)return")
      .replace("let url,done=false,loading=false","let url,done=false,loading=false,near=false")
      .replace("if(done)return\n   url=URL.createObjectURL(blob)","if(done||!near)return\n   url=URL.createObjectURL(blob)")
      .replace("if(entries.some(x=>x.isIntersecting)){obs.disconnect();load()}","near=entries.at(-1).isIntersecting;if(near)load();else if(url&&$('#largeChatPhoto')?.src!==url){URL.revokeObjectURL(url);url=null;view.textContent='Фото'}")
    text=text.replace('entrance();', 'tideEntrance();')
    for(const marker of ['tideEntrance();','mobileComposer(sendBtn,field)','sync();connect()','x=unpackChat(x)','}=encodeChat(path,body)','releaseIdle()','await compressPhoto(c)','near=entries.at(-1)','await mediaBlob(']){
      if(!text.includes(marker))throw Error('Missing mobile hook: '+marker)
    }
    text=text.replace('<div>Волна · веб-версия</div>',`<div>Волна · Версия ${version}</div><details class="credits"><summary>Лицензии</summary>Эмодзи адаптированы из OpenMoji 17.0.0 (openmoji.org). Изменены цвета и контуры. CC BY-SA 4.0 · creativecommons.org/licenses/by-sa/4.0/</details>`)
      .replace('else pearlText(el,v);','else mobileText(el,v);')
      .replace('quote.textContent=m[15].text','mobileText(quote,m[15].text)')
      .replace('el.textContent=preview','mobileText(el,preview)')
      .replace('mountDrawer();showIdentity()', 'mountDrawer();addQuickSettings();showIdentity()')
      .replace("for(const emoji of ['❤️','👍','😂','😮','😢','🔥'])", "for(const emoji of quickReactions())")
      .replace("  sheet.querySelector('.sheetTop').after(actions)",`  sheet.querySelector('.sheetTop').after(actions)
  if(m[14].some(r=>r.mine&&!quickReactions().includes(r.emoji))){
   const remove=document.createElement('button')
   remove.textContent='Убрать мою реакцию'
   remove.onclick=()=>{sheet.close();api('modify',{id:m[8],action:'react',emoji:''}).then(()=>{if(!live)sync()}).catch(error)}
   actions.after(remove)
  }`)
      .replace('if(modal){modal.close();return}',"if(modal){const editor=modal.querySelector('#attachEdit');if(editor?.editorBack)editor.editorBack();else modal.close();return}")
      .replace('function renderMedia(m,i){', 'function renderMedia(m,i){\n if(m[12]==="image"||m[12]==="movie"||(m[12]==="file"&&m[0].startsWith("GIF · ")&&m[0].endsWith(".gif")))return visualMessage(m,i)')
      .replace('function reactionIcon(emoji){','function reactionIcon(emoji){\n if(glassValues.has(emoji))return emojiImage(emoji)')
    text+='\n;\nconst roundFaces=new Set('+JSON.stringify(roundFaces)+');\nconst glassValues=new Set('+JSON.stringify(entries.map(e=>e[0]))+');\nconst extraPacks='+JSON.stringify(stickerPacks())+';\n'+readFileSync('gif-panel.js','utf8')+'\n'+readFileSync('mobile.js','utf8')+'\n'+readFileSync('attachments.js','utf8')+'\n'+readFileSync('video-strip.js','utf8')+'\n'+readFileSync('editor.js','utf8')+'\n'+readFileSync('visual-message.js','utf8')
  }
  if(name==='rooms.html'||name==='index.html'){
    const logo=readFileSync(source+'rooms.js','utf8').match(/id="homeLogo"[^>]*>(<svg.*?<\/svg>)/)[1]
    const rooms=name==='rooms.html'
    const bubbles=Array.from({length:19},(_,i)=>`<span class="seaBubble" style="--x:${(13+i*61.8)%100}%;--d:${4+i%4*2}px;--delay:-${(i*1.73)%11}s"></span>`).join('')
    const ribbons=['#15687e','#1397a6','#2bd7c5'].map((color,i)=>`<svg class="seaRibbon ${['first','second','third'][i]}" viewBox="0 0 800 200" preserveAspectRatio="none"><defs><linearGradient id="tideInk${i}" x2="0%" y2="100%"><stop stop-color="${color}"/><stop offset="1" stop-color="#061827"/></linearGradient></defs><path d="M0 25Q100 -13 200 25T400 25T600 25T800 25V205H0Z" fill="url(#tideInk${i})" stroke="#90ffee77" stroke-width="1"/></svg>`).join('')
    const splash='<div id="'+(rooms?'tide':'waveLogin')+'" aria-hidden="true"><div class="waveScene">'+bubbles+'<div class="waveBrand">'+logo+'<strong>Волна</strong></div>'+ribbons+'</div></div>'
    const script=rooms?'<script src="/rooms.js">':'<script src="/app.js">'
    text=text.replace(script,'<style>'+(rooms?mobileCSS:'')+readFileSync('wave.css','utf8')+'</style>'+splash+script)
  }
  writeFileSync(output+'/'+name,text)
}
