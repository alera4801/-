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
 const body=readFileSync('pearl/web/'+f).toString('base64')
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
 const snap=async(p,name)=>{await sleep(360);writeFileSync('pearl/'+name+'.png',Buffer.from((await p.cmd('Page.captureScreenshot',{format:'png'})).data,'base64'))}
 await a.api('me',{action:'saveProfile',name:'test',username:'testname'},401)
 for(const [i,p] of [a,b].entries()){
  await p.ev("document.querySelector('#name').value="+JSON.stringify(creds[i].name)+";document.querySelector('#pass').value="+JSON.stringify(creds[i].password)+";document.querySelector('#submit').click()")
  await sleep(1200)
  await p.until('typeof live!=="undefined"&&live&&ready','socket')
 }
 const click=(p,s)=>p.ev("document.querySelector('"+s+"').click()")
 for(const p of [a,b]){await click(p,'.row');await p.until('active===0','chat');log('entrance animations',await p.ev('appearing.length')); if(p===a){
 await sleep(115)
 writeFileSync('pearl/enter.png',Buffer.from((await p.cmd('Page.captureScreenshot',{format:'png'})).data,'base64'))
 }
}
 await sleep(500)
 const openFan=async()=>{
  const point=await a.ev('(()=>{let r=document.querySelector("#send").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()')
  await a.cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
  await sleep(730)
  await a.cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await a.until('!document.querySelector(".modeFan").hidden','longpress')
 }
 const tap=async()=>{
  const pt=await a.ev('(()=>{let r=document.querySelector("#send").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()')
  await a.cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]})
  await sleep(80)
  await a.cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await sleep(90)
 }
 const idle='document.querySelector("#send.emptySend")!==null',closed='document.querySelector(".modeFan").hidden'
 assert(await a.ev(idle))
 await tap();assert(await a.ev(closed))
 await snap(a,'idle')
 await click(a,'#emojiBtn')
 await snap(a,'grid')
 await click(a,'#pearlGrid button')
 await tap()
 await b.until('!!document.querySelector(".msg .pearl")','emoji')
 const id1=await a.ev('state[0].m.at(-1)[8]')
  await a.ev(`(()=>{const c=document.createElement("canvas");c.width=c.height=300;const g=c.getContext("2d");g.fillStyle="#2b7790";g.fillRect(0,0,300,300);g.fillStyle="#88ffee";g.font="96px system-ui";g.fillText("QA",80,185);return new Promise(ok=>c.toBlob(blob=>{let dt=new DataTransfer();dt.items.add(new File([blob],"qa.png",{type:"image/png"}));let f=document.querySelector("#chatFile");f.files=dt.files;f.dispatchEvent(new Event("change"));ok()}))})()`)
 await a.until('!!document.querySelector("#photoSend")','preview')
 await click(a,'#photoSend')
 await sleep(500)
 log(await a.ev('document.querySelector("#photoError")?.textContent'))
 await b.until('document.querySelector(".viewPhoto img")?.naturalWidth===300','photo')
 await snap(b,'received')
 await click(b,'.viewPhoto')
 assert(await b.ev('!!document.querySelector("#largeChatPhoto")'))
 const id2=await b.ev('document.querySelector(".pearlPhoto").dataset.key')
 for(const id of [id1,id2])await a.api('modify',{id,action:'delete'})
 await b.until('!document.querySelector(".pearlPhoto")','delete')
 log('emoji and photo OK')
 const msg='button-'+Date.now()
 await a.ev('document.querySelector("footer input").focus()')
 await a.cmd('Input.insertText',{text:msg})
 assert(!await a.ev(idle))
 await snap(a,'active')
 await openFan()
 assert(await a.ev('document.querySelector("footer input").value==="'+msg+'"'))
 await tap();assert(await a.ev(closed))
 await tap()
 assert(await a.ev('document.querySelectorAll("#send .spark").length===3'))
 assert(await a.ev(idle))
 const filter='state[0].m.filter(m=>m[0]==="'+msg+'")'
 await b.until(filter+'.length===1','delivery')
 await sleep(850)
 assert.equal(await b.ev(filter+'.length'),1)
 const id=await b.ev(filter+'[0][8]')
 await a.api('modify',{id,action:'delete'})
 await openFan()
 await click(a,'[data-mode=voice]')
 assert(await a.ev('!!document.querySelector(".clipRecorder")'))
 await click(a,'.trashClip')
 await openFan()
 await click(a,'[data-mode=video]')
 assert(await a.ev('!!document.querySelector(".roundPreview")'))
 log('idle, tap, draft, hold, three sparks, single delivery, voice and video OK')
}
try{await run()}catch(e){console.error(e.stack);process.exitCode=1}
finally{await call('Browser.close').catch(()=>{});proc.unref()}


