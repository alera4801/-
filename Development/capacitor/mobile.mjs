import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const source='../pearl/web/'
const files=['index.html','app.js','style.css','rooms.js','rooms.html']
const output='android/app/src/main/assets/mobile'
mkdirSync(output,{recursive:true})
const dataFile=name=>readFileSync('node_modules/emojibase-data/'+name,'utf8')
const groups=JSON.parse(dataFile('ru/messages.json')).groups.filter(g=>g.order!==2)
const entries=JSON.parse(dataFile('ru/data.json')).filter(e=>e.group!=null&&e.group!==2)
  .sort((a,b)=>a.order-b.order)
  .flatMap(e=>[e,...(e.skins||[])].map(v=>[v.emoji,v.label,e.group,(e.tags||[]).join(' '),v!==e]))
writeFileSync(output+'/emoji.json',JSON.stringify({groups,entries,license:dataFile('LICENSE')}))
for(const name of files){
  let text=readFileSync(source+name,'utf8').replaceAll('\r\n','\n')
  if(name==='rooms.js'){
    text=text.replace('function applySnapshot(x){','function applySnapshot(x){\n x=unpackChat(x)')
      .replace('async function api(path,body={}){','async function api(path,body={}){\n ;({path,body}=encodeChat(path,body))')
      .replace('bindVoice(sendBtn,field);','mobileComposer(sendBtn,field);')
      .replaceAll('footer input','footer textarea')
      .replace('<input maxlength="1600" autocomplete="off" placeholder="Сообщение" enterkeyhint="send">','<textarea rows="1" maxlength="1600" aria-label="Сообщение" placeholder="Сообщение" enterkeyhint="enter"></textarea>')
      .replace("a.value='';sendBtn","a.value='';a.dispatchEvent(new Event('input'));sendBtn")
      .replace("await api('post',{dest,body,stamp,replyTo:target?.id})","await sendInOrder({dest,body,stamp,replyTo:target?.id})")
      .replace("recorderUI={exit,hide:", "recorderUI={exit,releaseHold(){if(phase==='recording'&&time()>=500)finish(true);else if(phase==='recording'||phase==='waiting')exit()},hide:")
      .replace('const post=posts.get(m[8])','const post=displayPosts.get(m[8])')
      .replace('const parent=posts.get(post?.replyTo)','const parent=displayPosts.get(post?.replyTo)')
      .replace('const source=posts.get(m[8])','const source=displayPosts.get(m[8])')
      .replace('connect()\nsetInterval','sync();connect()\nsetInterval')
      .replace("waiting:'Подключение…'","waiting:video?'Включаем камеру…':'Включаем микрофон…'")
      .replace("send.innerHTML=clipIcon(mode,send.disabled)","send.innerHTML=clipIcon('send',send.disabled)")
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
    for(const marker of ['mobileComposer(sendBtn,field)','sync();connect()','x=unpackChat(x)','}=encodeChat(path,body)','releaseIdle()','await compressPhoto(c)','near=entries.at(-1)','await mediaBlob(']){
      if(!text.includes(marker))throw Error('Missing mobile hook: '+marker)
    }
    text+='\n;\n'+readFileSync('mobile.js','utf8')
  }
  if(name==='rooms.html')text=text.replace('<script src="/rooms.js">','<style>'+readFileSync('mobile.css','utf8')+'</style><script src="/rooms.js">')
  writeFileSync(output+'/'+name,text)
}
