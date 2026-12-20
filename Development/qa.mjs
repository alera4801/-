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
const proc=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-pipe','--no-first-run','--disable-background-networking','--disable-gpu','--disable-dev-shm-usage','--user-data-dir='+dir,'--ignore-certificate-errors-spki-list='+pin,'about:blank'],{windowsHide:true,stdio:['ignore','ignore','ignore','pipe','pipe']})
let id=0,buf=''
const tasks=new Map()
proc.stdio[4].setEncoding('utf8').on('data',d=>{
 const parts=(buf+d).split('\0');buf=parts.pop()
 for(const s of parts){const x=JSON.parse(s);tasks.get(x.id)?.(x);tasks.delete(x.id)}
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
 const html=execFileSync('tar',['-xOf','../APK/Volna-0.11.apk','assets/index.html'],{encoding:'utf8',maxBuffer:5000000})
 const fn=html.match(/function serverLink\(raw\)\{[^]*?\n\}/)[0]
 const a=await page(),b=await page()
 for(const [url,ok] of [[origin,false],['https://10.1.1.1:9443',false],['https://10.1.1.1:8443',true],['https://10.1.1.1:8443/#invite='+'a'.repeat(43),true]]){
 assert.equal(await a.ev('!!('+fn+')('+JSON.stringify(url)+')'),ok)
 }
 log('APK 0.11 URL rules OK')
 log('HTTPS and two Chrome contexts OK')
 const file='../Backups/volna-dev-test.json'
 const first=!existsSync(file)
 const creds=first?['ReefQA','TideQA'].map(name=>({name,password:randomBytes(24).toString('hex')})):JSON.parse(readFileSync(file))
 if(first)writeFileSync(file,JSON.stringify(creds),{flag:'wx'})
 const count=()=>Number(docker('db','psql','-U','volna','-d','volna','-Atc','select (select count(*) from accounts)+(select count(*) from members)').trim())
 if(count()===0){
 docker('app','node','server.mjs','invite')
 const code=docker('app','cat','/out/invite.html').match(/#invite=([\w-]{43})/)[1]
 await a.api('register',{...creds[0],code})
 await a.api('logout')
 log('admin registered')
 }
 await a.api('login',creds[0])
 if(count()===1){
 const {link,qr}=await a.api('invite')
 assert(qr.length>20&&link.startsWith(origin))
 const code=link.split('=')[1]
 await b.api('register',{...creds[1],code})
 await b.api('logout')
 await b.api('register',{...creds[1],name:'OtherQA',code},409)
 log('member, QR, one use OK')
 }
 assert.equal(count(),2)
 await b.api('login',{...creds[1],password:randomBytes(20).toString('hex')},401)
 await b.api('login',creds[1])
 await b.api('invite',{},403)
 const ticket=await a.api('invite')
 assert(ticket.link.startsWith(origin)&&ticket.qr.length>20)
 const ttl=Number(docker('db','psql','-U','volna','-d','volna','-Atc','select max(expires)-floor(extract(epoch from now())*1000) from tickets'))
 assert(ttl>86340000&&ttl<=86401000)
 const digest=createHash('sha256').update(ticket.link.split('=')[1]).digest('hex')
 docker('db','psql','-U','volna','-d','volna','-Atc',"update tickets set expires=0 where code='"+digest+"'")
 await b.api('register',{...creds[1],name:'ExpiredQA',code:ticket.link.split('=')[1]},409)
 assert.equal(count(),2)
 log('24h and expired ticket OK')
 const A=(await a.api('me')).user.id,B=(await b.api('me')).user.id
 for(const p of [a,b]){
 await p.cmd('Page.navigate',{url:origin+'/rooms.html'})
 await p.until('typeof live!=="undefined"&&live&&ready','socket')
 }
 log('login, permissions, two WSS OK')
 const open=async(p,i)=>{await p.ev('location.hash="chat"+'+i);await p.until('active==='+i+'&&!!document.querySelector("#liveStatus")','open')}
 await open(a,0)
 const status=t=>'document.querySelector("#liveStatus")?.textContent==='+JSON.stringify(t)
 await a.until(status('В сети'),'online')
 const prefix=Date.now()+'-'
 const send=(p,dest,s,extra={})=>p.api('post',{dest,body:prefix+s,...extra})
 const has=s=>'[...posts.values()].some(p=>p.body==="'+prefix+s+'")'
 const find=async(p,s)=>(await p.api('sync')).posts.find(m=>m.body===prefix+s)
 const start=Date.now()
 await a.ev('add(0,"'+prefix+'one")')
 await b.until(has('one'),'delivery')
 log('delivery ms',Date.now()-start)
 await wait(async()=>!!(await find(a,'one')).delivered,'delivered')
 assert.equal((await find(a,'one')).seen,0)
 await open(b,0)
 await wait(async()=>!!(await find(a,'one')).seen,'seen')
 await a.until('Array.from(document.querySelectorAll(".mine .checks")).at(-1)?.getAttribute("aria-label")==="Прочитано"','read indicator')
 log('receipts OK')
 await b.ev('(()=>{let e=document.querySelector("footer input");e.value="qa";e.dispatchEvent(new Event("input",{bubbles:true}))})()')
 await a.until(status('Печатает…'),'typing')
 await a.until(status('В сети'),'typing expired')
 log('typing OK')
 const msg=(await find(a,'one')).id
 await b.api('modify',{id:msg,action:'edit',body:'x'},403)
 await a.api('modify',{id:msg,action:'edit',body:prefix+'edited'})
 await b.until(has('edited'),'edit')
 await a.api('modify',{id:msg,action:'delete'})
 await b.until('posts.get("'+msg+'")?.gone===1','delete')
 await send(a,B,'stamp',{stamp:3})
 await b.until('!!document.querySelector(".msg.stamp img,.msg.stamp svg")','sticker')
 log('edit delete sticker OK')
 for(const category of [1,2]){
 const {id}=await a.api('room',{name:prefix+category,category})
 await send(a,id,'room'+category)
 await b.until(has('room'+category),'room')
 await b.api('post',{dest:id,body:prefix+'reply'+category},category===1?200:403)
 if(category===1)await a.until(has('reply1'),'reply')
 }
 log('group and channel OK')
 await b.cmd('Network.enable')
 const net=offline=>b.cmd('Network.emulateNetworkConditions',{offline,latency:0,downloadThroughput:-1,uploadThroughput:-1})
 await b.ev('(()=>{let e=document.querySelector("footer input");e.value="more";e.dispatchEvent(new Event("input",{bubbles:true}))})()')
 await a.until(status('Печатает…'),'typing before loss')
 await net(true)
 await b.ev('socket?.close()')
 await a.until('!online.has("'+B+'")','presence event')
 const stale=!(await a.ev(status('Не в сети')))
 log('stale typing after disconnect',stale)
 await send(a,B,'unread')
 const unread=await find(a,'unread')
 assert.equal(unread.seen,0)
 await a.api('modify',{id:unread.id,action:'delete'})
 await a.until('!posts.has("'+unread.id+'")','unread deletion')
 for(let i=0;i<15;i++)await send(a,B,'seq'+i)
 assert(!await b.ev(has('seq0')))
 await net(false)
 await b.until('live&&'+has('seq14'),'reconnect',16000)
 const seq=await b.ev('state[0].m.filter(m=>m[0].startsWith("'+prefix+'seq")).map(m=>m[0])')
 assert.deepEqual(seq,Array.from({length:15},(_,i)=>prefix+'seq'+i))
 await b.ev('socket.close()')
 await b.until('!live','disconnect')
 await b.until('live','auto retry',12000)
 assert.equal(await b.ev('state[0].m.filter(m=>m[0].startsWith("'+prefix+'seq")).length'),15)
 log('reconnect, 15 ordered, no duplicates OK')
 await b.ev('window.WebSocket=undefined;socket.close()')
 await b.until('!live','fallback')
 await sleep(500)
 await send(a,B,'fallback')
 await b.until(has('fallback'),'poll',8500)
 log('HTTPS fallback OK')
 assert(!await b.ev(has('unread')))
 assert(!stale,'typing still visible for offline user')
}
try{await run()}catch(e){console.error(e.stack?.split('\n').slice(0,5).join('\n'));process.exitCode=1}
finally{await call('Browser.close').catch(()=>{});proc.unref()}


