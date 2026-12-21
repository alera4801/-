import {silhouettes} from './silhouettes.mjs'
import {stickerPacks} from './sticker-packs.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const source='../pearl/web/'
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
for(const {emoji,group} of emojiSource){
  if(!glass[emoji])throw Error('Missing VolnaGlass glyph: '+emoji)
  glass[emoji]=glass[emoji].replaceAll('#fff0cf','#deffff').replaceAll('#0f5065','#28bccd')
  if(!roundFaces.includes(emoji)&&!silhouettes[emoji]&&emoji!=='🫠'){
    // Keep fine interior strokes distinct from bright fills at chat sizes.
    glass[emoji]=glass[emoji].replaceAll('stroke="#072f43"',group===9?'stroke="#24647b"':'stroke="#137585"')
  }
}
const rim='data:image/svg+xml;base64,'+readFileSync('../../Assets/Emoji/VolnaLine/rim.svg').toString('base64')
const mobileCSS=readFileSync('mobile.css','utf8').replace('VOLNA_RIM',rim)
const entries=emojiSource
  .sort((a,b)=>a.order-b.order)
  .map(e=>[e.emoji,e.label,e.group,(e.tags||[]).join(' ')])
writeFileSync(output+'/emoji.json',JSON.stringify({groups,entries,images:entries.map(([v])=>Buffer.from(glass[v]).toString('base64')),artwork:'Volna · adapted from OpenMoji 17.0.0 (https://openmoji.org), CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)',license:dataFile('LICENSE')}))
for(const name of files){
  let text=readFileSync(source+name,'utf8').replaceAll('\r\n','\n')
  if(name==='rooms.js'){
    text=text.replace('function applySnapshot(x){','function applySnapshot(x){\n x=unpackChat(x)')
      .replace('async function api(path,body={}){','async function api(path,body={}){\n ;({path,body}=encodeChat(path,body))')
      .replace('if(!legacy)img.className=', 'if(!legacy&&id<extraPacks[0].start)img.className=')
      .replace('bindVoice(sendBtn,field);','mobileComposer(sendBtn,field);')
      .replaceAll('footer input','footer textarea')
      .replace('<input maxlength="1600" autocomplete="off" placeholder="Сообщение" enterkeyhint="send">','<textarea rows="1" maxlength="1600" aria-label="Сообщение" placeholder="Сообщение" enterkeyhint="enter"></textarea>')
      .replace("a.value='';sendBtn","a.value='';a.dispatchEvent(new Event('input'));sendBtn")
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
    text=text.replace('else pearlText(el,v);','else mobileText(el,v);')
      .replace('quote.textContent=m[15].text','mobileText(quote,m[15].text)')
      .replace("el.textContent=busy?'Печатает…':el.dataset.preview","mobileText(el,busy?'Печатает…':el.dataset.preview)")
      .replace('<button id="out">Выйти из аккаунта</button>', '<button id="out">Выйти из аккаунта</button><p class="artCredit">Эмодзи «Волны» созданы с использованием графики OpenMoji 17.0.0 (openmoji.org). Изменены контуры и палитра. CC BY-SA 4.0 · creativecommons.org/licenses/by-sa/4.0/</p>')
      .replace('function reactionIcon(emoji){','function reactionIcon(emoji){\n if(glassValues.has(emoji))return emojiImage(emoji)')
    text+='\n;\nconst roundFaces=new Set('+JSON.stringify(roundFaces)+');\nconst glassValues=new Set('+JSON.stringify(entries.map(e=>e[0]))+');\nconst extraPacks='+JSON.stringify(stickerPacks())+';\n'+readFileSync('mobile.js','utf8')
  }
  if(name==='rooms.html'){
    const logo=readFileSync(source+'rooms.js','utf8').match(/id="homeLogo"[^>]*>(<svg.*?<\/svg>)/)[1]
    const splash='<div id="tide" aria-hidden="true">'+logo+'<strong>Волна</strong>Подключение…</div>'
    text=text.replace('<script src="/rooms.js">','<style>'+mobileCSS+'</style>'+splash+'<script src="/rooms.js">')
  }
  writeFileSync(output+'/'+name,text)
}
