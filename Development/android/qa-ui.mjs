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
 for(const s of parts){const x=JSON.parse(s);if(x.method==='Runtime.consoleAPICalled'&&x.params.type==='error')console.log(x.params.args[0]?.description?.slice(0,200));if(x.method==='Network.webSocketFrameError')console.log(x.params.errorMessage);if(x.method==='Log.entryAdded')console.log(x.params.entry.text.slice(0,175));if(x.method==='Runtime.exceptionThrown')console.log(x.params.exceptionDetails.exception?.description?.slice(0,180));if(x.method==='Fetch.requestPaused'){console.log(new URL(x.params.request.url).pathname);
 const {requestId,request}=x.params
 const f=new URL(request.url).pathname.slice(1)||'index.html'
 const mime={'js':'application/javascript','css':'text/css','html':'text/html','svg':'image/svg+xml'}[f.split('.').pop()]
 const body=execFileSync('tar',['-xOf','../APK/Volna-Spiral-0.13-preview.apk','assets/'+f],{maxBuffer:3000000}).toString('base64')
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
 const r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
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
 for(const [i,p] of [a,b].entries()){
  await p.api('login',creds[i])
  await p.cmd('Page.navigate',{url:origin+'/rooms.html'})
  await sleep(1200);log(await p.ev('[live,ready,typeof connect,typeof reset,socket?.readyState,document.hidden,document.querySelector(".tools .logo svg")?.getAttribute("viewBox"),retry]'));await p.until('typeof live!=="undefined"&&live&&ready','socket')
 }
 const snap=async(p,name)=>writeFileSync('android/out/'+name+'.png',Buffer.from((await p.cmd('Page.captureScreenshot',{format:'png'})).data,'base64'))
 await a.ev('switchTab(1)');await sleep(550)
 assert(await a.ev('document.querySelector("#compose svg")?.getAttribute("viewBox")==="0 0 128 128"'))
 await snap(a,'compose')
 await a.ev('switchTab(0)');await sleep(550)
 await b.ev('location.hash="chat0"')
 await b.until('!!document.querySelector("#send")','chat')
 await b.ev('(()=>{let e=document.querySelector("footer input");e.value="draft";e.dispatchEvent(new Event("input",{bubbles:true}))})()')
 await a.until('document.querySelector(".row .sub")?.textContent==="Печатает…"','typing')
 await snap(a,'typing')
 await a.until('!document.querySelector(".row .busy")','reset')
 log('logo, typing & restore OK')
 const point=await b.ev('(()=>{let r=document.querySelector("#send").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()')
 const press=async()=>{
  await b.cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
  await sleep(680)
  await b.cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await b.until('sheet.open&&!!document.querySelector("#asVoice")','chooser')
 }
 await press();await snap(b,'choose')
 await b.ev('document.querySelector("#asText").click()')
 assert(await b.ev('document.querySelector("footer input").value==="draft"'))
 await b.ev('document.querySelector("footer input").value=""')
 await press()
 await b.ev('document.querySelector("#asVoice").click()')
 await sleep(600);log(await b.ev('[sheet.open,sheet.innerText.slice(0,100)]'));await b.until('!!document.querySelector("#stopRec")','record')
 await sleep(2300)
 await b.ev('document.querySelector("#stopRec").click()')
 await b.until('!!document.querySelector("#playRec")','player')
 await snap(b,'player')
 await b.ev('document.querySelector("#playRec").click()')
 await b.until('Number(document.querySelector("#seekRec").value)>0.1','play')
 await b.ev('document.querySelector("#playRec").click()')
 await b.until('document.querySelector("#playRec").ariaLabel==="Воспроизвести"','pause')
 await b.ev('document.querySelector("#discardRec").click()')
 log('long press with and without text, draft, record, playback, pause and discard OK')
}
try{await run()}catch(e){console.error(e.stack);process.exitCode=1}
finally{await call('Browser.close').catch(()=>{});proc.unref()}




