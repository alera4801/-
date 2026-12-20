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
 const body=execFileSync('tar',['-xOf','../APK/Volna-0.13-bubble.apk','assets/'+f],{maxBuffer:3000000}).toString('base64')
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
 const snap=async(p,name)=>{await sleep(360);writeFileSync('bubble/apk-'+name+'.png',Buffer.from((await p.cmd('Page.captureScreenshot',{format:'png'})).data,'base64'))}
 await a.api('me',{action:'saveProfile',name:'test',username:'testname'},401)
 for(const [i,p] of [a,b].entries()){
  await p.ev("document.querySelector('#name').value="+JSON.stringify(creds[i].name)+";document.querySelector('#pass').value="+JSON.stringify(creds[i].password)+";document.querySelector('#submit').click()")
  await sleep(1200)
  await p.until('typeof live!=="undefined"&&live&&ready','socket')
 }
 for(const [p,w,h] of [[a,390,844],[b,510,660],[a,320,568]]){
 await p.cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:true})
 await p.ev("document.querySelector('.logo').click()")
 await snap(p,'panel'+w)
 log(await p.ev('[".tabs button",".sheetTop b","#sheet",".drawerTech small"].map(q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.bottom]})'))
 if(w===320){await p.ev('sheet.scrollTop=sheet.scrollHeight');await snap(p,'bottom')}
 assert(await p.ev('sheet.open&&sheet.scrollWidth<=sheet.clientWidth+1'))
 await p.ev("document.querySelector('#editProfile').click()")
 assert(await p.ev('!!document.querySelector("#profileForm")'))
 if(w===390){
  await p.ev(`(()=>{const c=document.createElement("canvas");c.width=c.height=300;const g=c.getContext("2d");g.fillStyle="#2b7790";g.fillRect(0,0,300,300);g.fillStyle="#88ffee";g.font="96px system-ui";g.fillText("QA",80,185);return new Promise(ok=>c.toBlob(blob=>{let dt=new DataTransfer();dt.items.add(new File([blob],"qa.png",{type:"image/png"}));let f=document.querySelector("#photoFile");f.files=dt.files;f.dispatchEvent(new Event("change"));ok()}))})()`)
 await p.until('!!document.querySelector("#photoPlace img")&&!document.querySelector("#saveProfile").disabled','preview')
 await snap(p,'preview')
 await p.ev("document.querySelector('#saveProfile').click()")
 await p.until('!!document.querySelector("#identity img")','saved')
 await snap(p,'saved')
 await b.until('!!document.querySelector(".row .face img")','received')
 await snap(b,'received')
 assert(await p.ev('getComputedStyle(document.querySelector("#identity .face"),"::before").display!=="none"'))
 await p.api('me',{action:'saveProfile',name:creds[0].name,username:'',photo:''})
 }
 await p.ev('window.volnaBack()')
 await p.ev("document.querySelector('.logo').click()")
 await p.ev('window.volnaBack()')
 assert(await p.ev('!sheet.open'))
 log(w,'OK')
 }
}
try{await run()}catch(e){console.error(e.stack);process.exitCode=1}
finally{await call('Browser.close').catch(()=>{});proc.unref()}




