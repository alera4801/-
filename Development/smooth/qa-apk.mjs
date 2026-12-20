import {spawn,execFileSync} from 'node:child_process'
import {randomBytes,X509Certificate,createHash} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import assert from 'node:assert/strict'
import https from 'node:https'
const origin='https://127.0.0.1:9443'
const docker=(...args)=>execFileSync('docker',['compose','-p','volna-dev','exec','-T',...args],{encoding:'utf8'})
const ca=docker('proxy','cat','/data/caddy/pki/authorities/local/root.crt')
const leaf=docker('proxy','cat','/data/caddy/certificates/local/127.0.0.1/127.0.0.1.crt')
await new Promise((ok,no)=>https.get(origin,{ca},r=>{r.resume();assert.equal(r.statusCode,200);ok()}).on('error',no))
const pin=createHash('sha256').update(new X509Certificate(leaf).publicKey.export({type:'spki',format:'der'})).digest('base64')
const dir=mkdtempSync(join(tmpdir(),'volna-dev-'))
const proc=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--remote-debugging-pipe','--no-first-run','--disable-background-networking','--disable-gpu','--disable-dev-shm-usage','--user-data-dir='+dir,'--ignore-certificate-errors-spki-list='+pin,'about:blank'],{windowsHide:true,stdio:['ignore','ignore','ignore','pipe','pipe']})
let id=0,buf=''
const tasks=new Map()
proc.stdio[4].setEncoding('utf8').on('data',d=>{
 const parts=(buf+d).split('\0');buf=parts.pop()
 for(const s of parts){const x=JSON.parse(s);if(x.method==='Runtime.consoleAPICalled'&&x.params.type==='error')console.log(x.params.args[0]?.description?.slice(0,200));if(x.method==='Network.webSocketFrameError')console.log(x.params.errorMessage);if(false)console.log(x.params.entry.text.slice(0,175));if(x.method==='Runtime.exceptionThrown')console.log(x.params.exceptionDetails.exception?.description?.slice(0,180));if(x.method==='Fetch.requestPaused'){console.log(new URL(x.params.request.url).pathname);
 const {requestId,request}=x.params
 const f=new URL(request.url).pathname.slice(1)||'index.html'
 const mime={'js':'application/javascript','css':'text/css','html':'text/html','svg':'image/svg+xml'}[f.split('.').pop()]
 const body=execFileSync('tar',['-xOf','../APK/Volna-0.13-smooth.apk','assets/'+f],{maxBuffer:3000000}).toString('base64')
 call('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:mime+'; charset=utf-8'}],body},x.sessionId)
 }
 tasks.get(x.id)?.(x);tasks.delete(x.id)}
})
function call(method,params={},sessionId){
 return new Promise((ok,no)=>{
 const i=++id,t=setTimeout(()=>no(Error(method+' timeout')),12000)
 tasks.set(i,x=>{clearTimeout(t);x.error?no(Error(method+' '+x.error.message)):ok(x.result)})
 proc.stdio[3].write(JSON.stringify({id:i,method,params,sessionId})+'\0')
 })
}
const wait=async(fn,label,ms=5500)=>{
 for(let t=Date.now();Date.now()-t<ms;){if(await fn())return;await sleep(40)}
 throw Error(label)
}
async function page(){
 const {browserContextId}=await call('Target.createBrowserContext')
 const {targetId}=await call('Target.createTarget',{browserContextId,url:'about:blank'})
 const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true})
 const cmd=(m,p)=>call(m,p,sessionId)
 const ev=async expression=>{
 const r=await cmd('Runtime.evaluate',{expression,userGesture:true,returnByValue:true,awaitPromise:true})
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.className+' line '+r.exceptionDetails.lineNumber)
 return r.result.value
 }
 await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
 await cmd('Emulation.setFocusEmulationEnabled',{enabled:true})
 await cmd('Log.enable');await cmd('Network.enable');await cmd('Runtime.enable');await cmd('Fetch.enable',{patterns:['/rooms.js','/app.js','/style.css','/fish.svg'].map(p=>({urlPattern:origin+p}))})
 await cmd('Page.navigate',{url:origin})
 await wait(()=>ev('location.origin==="'+origin+'" && document.readyState==="complete"'),'landing')
 async function api(path,data={},expect=200){
 const [status,out]=await ev('fetch("/'+path+'",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify('+JSON.stringify(data)+')}).then(async r=>[r.status,await r.json()])')
 assert.equal(status,expect,path+' '+status);return out
 }
 return {ev,api,cmd,until:(expr,label,ms)=>wait(()=>ev(expr),label,ms)}
}
const log=console.log
async function run(){
 const creds=JSON.parse(readFileSync('../Backups/volna-dev-test.json'))
 const a=await page(),b=await page()
 const snap=async(p,name)=>{await sleep(360);writeFileSync('smooth/apk-'+name+'.png',Buffer.from((await p.cmd('Page.captureScreenshot',{format:'png'})).data,'base64'))}
 await a.api('me',{action:'saveProfile',name:'test',username:'testname'},401)
 for(const [i,p] of [a,b].entries()){
  await p.ev("document.querySelector('#name').value="+JSON.stringify(creds[i].name)+";document.querySelector('#pass').value="+JSON.stringify(creds[i].password)+";document.querySelector('#submit').click()")
  await sleep(1200)
  await p.until('typeof live!=="undefined"&&live&&ready','socket')
 }
 const click=(p,s)=>p.ev("document.querySelector('"+s+"').click()")
 for(const p of [a,b]){await click(p,'.row');await p.until('active===0','chat');log('entrance animations',await p.ev('appearing.length'))}
 await sleep(500)
 const openFan=async()=>{
  const point=await a.ev('(()=>{let r=document.querySelector("#send").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()')
  await a.cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
  await sleep(730)
  await a.cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await a.until('!document.querySelector(".modeFan").hidden','longpress')
 }
 await a.ev("window.prompt=(key,kind)=>key==='volna-record'?'mic':null")
 await openFan()
 await click(a,'[data-mode=voice]')
 await click(a,'.recToggle')
 await a.until('document.querySelector("#notice").textContent.includes("Android не разрешил микрофон")','denial')
 await a.ev("window.prompt=(key,kind)=>key==='volna-record'?'ok':null")
 log('simulated permission denial and retry')
 const msgs=[]
 for(const k of ['voice','video']){
  const video=k==='video',sel=video?'.circleMsg':'.soundMsg'
  const before=await b.ev('document.querySelectorAll("'+sel+'").length')
  await openFan()
  if(!video)await snap(a,'fan')
  await click(a,'[data-mode='+k+']')
  if(!video)await snap(a,'ready')
  await click(a,'.recToggle')
  await sleep(650)
  log(await a.ev('document.querySelector(".clipRecorder")?.dataset.phase || document.querySelector("#notice").textContent'))
  await a.until('document.querySelector(".clipRecorder")?.dataset.phase==="recording"','record '+k)
  await sleep(700)
  await snap(a,k+'-record')
  await click(a,'.recToggle')
  assert(await a.ev('document.querySelector(".clipRecorder").dataset.phase==="paused"'))
  await sleep(300)
  await click(a,'.recToggle')
  await sleep(1600)
  await click(a,'.postClip')
  await sleep(600)
  log(await a.ev('document.querySelector(".clipNote")?.textContent'))
  await b.until('document.querySelectorAll("'+sel+'").length==='+ (before+1),'recipient '+k,10000)
  const id=await b.ev('Array.from(document.querySelectorAll("'+sel+'")).at(-1).dataset.key')
  msgs.push(id)
  const row='[data-key="'+id+'"]'
  await snap(b,k+'-idle')
  await click(b,row+' .clipPlay')
  const el='document.querySelector(\''+row+' '+(video?'video':'audio')+'\')'
  await b.until(el+'.currentTime>0.15','play '+k,6000)
  if(video)assert(await b.ev(el+'.videoWidth>0'))
  await snap(b,k+'-play')
  await click(b,row+' .clipPlay')
  assert(await b.ev(el+'.paused'))
  const from=await b.ev(el+'.currentTime')
  await click(b,row+' .clipPlay')
  await b.until(el+'.currentTime>'+from,'resume')
  await a.api('modify',{id,action:'edit',body:'bad'},400)
  log(k,'send, receive, play, pause, resume OK')
 }
 await b.cmd('Page.reload',{ignoreCache:true});await sleep(1200)
 await b.until('typeof ready!=="undefined"&&ready&&live','reload')
 if(await b.ev('active<0'))await click(b,'.row')
 await sleep(500)
 for(const id of msgs){
  const r='[data-key="'+id+'"]'
  await click(b,r+' .clipPlay')
  await b.until('document.querySelector(\''+r+'\').classList.contains("playing")','after reload')
  await a.api('modify',{id,action:'delete'})
  await b.until('!document.querySelector(\''+r+'\')','delete')
  assert.equal(await b.ev("mediaFetch('get:"+id+"').then(()=>false,()=>true)"),true)
 }
 for(const [kind,dur] of [['audio',300001],['video',60001]]){
 const q=await a.ev(`fetch('/media',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Volna-Media':['put',crypto.randomUUID(),state[0].id,'${kind}','webm',${dur},0].join(':')}}).then(r=>r.status)`)
 assert.equal(q,400)
 }
 for(const [mode,limit] of [['voice',300000],['video',60000]]){
  await openFan()
  await click(a,'[data-mode='+mode+']')
  await click(a,'.recToggle')
  await a.until('document.querySelector(".clipRecorder")?.dataset.phase==="recording"','start')
  await sleep(850)
  await a.ev('performance.now=()=>Performance.prototype.now.call(performance)+'+(limit-1500))
  await a.until('document.querySelector(".clipRecorder")?.dataset.phase==="review"','auto stop')
  assert.equal(await a.ev('document.querySelector(".recTime").textContent'),mode==='voice'?'5:00':'1:00')
  await a.ev('delete performance.now')
  await click(a,'.trashClip')
  log(mode,'auto stop OK')
 }
 log('reload, delete and limits OK')
 const swipe=async dx=>{
  const touch=async(type,x)=>a.cmd('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:385}]})
  await touch('touchStart',48)
  for(let i=1;i<=8;i++){await touch('touchMove',48+dx*i/8);await sleep(23)}
  await touch('touchEnd',0);await sleep(450)
 }
 await swipe(32);assert(await a.ev('active===0&&!sheet.open'))
 await swipe(225);await a.until('active===-1&&!sheet.open','swipe back')

 log('swipe OK')
}
try{await run()}catch(e){console.error(e.stack);process.exitCode=1}
finally{await call('Browser.close').catch(()=>{});proc.unref()}


