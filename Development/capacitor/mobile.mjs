import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const source='../pearl/web/'
const files=['index.html','app.js','style.css','rooms.js','rooms.html']
const output='android/app/src/main/assets/mobile'
mkdirSync(output,{recursive:true})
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
    for(const marker of ['mobileComposer(sendBtn,field)','sync();connect()','x=unpackChat(x)','}=encodeChat(path,body)']){
      if(!text.includes(marker))throw Error('Missing mobile hook: '+marker)
    }
    text+='\n;\n'+readFileSync('mobile.js','utf8')
  }
  if(name==='rooms.html')text=text.replace('<script src="/rooms.js">','<style>'+readFileSync('mobile.css','utf8')+'</style><script src="/rooms.js">')
  writeFileSync(output+'/'+name,text)
}
