import http from 'node:http'
import https from 'node:https'
import {readFileSync} from 'node:fs'
import {X509Certificate} from 'node:crypto'
import QR from './qr/vendor/QRCode/index.js'
const host=process.env.PUBLIC_HOST
if(!/^[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$/.test(host)) throw Error('Expected Funnel hostname')
const external='https://'+host
const upstream='192.168.1.56:8443'
const ca=new X509Certificate(readFileSync('/ca.der')).toString()
const get=new Set(['/','/app.js','/rooms.js','/rooms.html','/style.css'])
const post=new Set(['/me','/login','/logout','/register','/invite','/room','/sync','/ack','/post','/modify'])
function options(req,ws=false){
 const headers={host:upstream}
 if(req.method==='POST'||ws)headers.origin='https://'+upstream
 if(req.method==='POST')headers['content-type']='application/json'
 if(req.headers.cookie)headers.cookie=req.headers.cookie
 if(ws){
  headers.connection='Upgrade';headers.upgrade='websocket'
  headers['sec-websocket-key']=req.headers['sec-websocket-key']
  headers['sec-websocket-version']='13'
 }
 return {method:req.method,hostname:'192.168.1.56',port:8443,path:req.url,headers,ca,rejectUnauthorized:true}
}
const server=http.createServer({requestTimeout:150000,headersTimeout:10000},async(req,res)=>{
 const fail=n=>{if(res.headersSent)res.destroy();else res.writeHead(n).end()}
 if(req.headers.host!==host)return fail(403)
 if(req.url==='/media'){
  if(req.method!=='POST'||req.headers.origin!==external||req.headers['content-type']!=='application/octet-stream')return fail(403)
  const meta=req.headers['x-volna-media']||''
  if(!/^[a-z0-9:-]{1,180}$/.test(meta))return fail(400)
  const len=Number(req.headers['content-length']||0)
  if(len>12582912)return fail(413)
  const opts=options(req)
  opts.headers['content-type']='application/octet-stream'
  opts.headers['x-volna-media']=meta
  const up=https.request(opts,r=>{
   res.writeHead(r.statusCode,{'content-type':r.headers['content-type']||'application/octet-stream','cache-control':'no-store','x-content-type-options':'nosniff'})
   r.on('error',()=>res.destroy());r.pipe(res)
  })
  up.setTimeout(120000,()=>up.destroy())
  up.on('error',()=>{if(!res.headersSent)fail(502)})
  req.on('aborted',()=>up.destroy())
  res.on('close',()=>up.destroy())
  req.pipe(up)
  return
 }
 const isPost=req.method==='POST'&&post.has(req.url)
 if(!isPost&&!(req.method==='GET'&&get.has(req.url)))return fail(404)
 if(isPost&&(req.headers.origin!==external||req.headers['content-type']!=='application/json'))return fail(403)
 const body=[];let size=0
 try{
  for await(const c of req){size+=c.length;if(size>12000||!isPost)return fail(413);body.push(c)}
  const out=https.request(options(req),async r=>{
   try{
    const h={'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'}
    for(const k of ['content-type','set-cookie'])if(r.headers[k])h[k]=r.headers[k]
    if(r.headers['content-security-policy'])h['content-security-policy']=r.headers['content-security-policy'].replace('wss://'+upstream,'wss://'+host)
    if(req.url==='/invite'&&r.statusCode===200){
     let data='';for await(const c of r)data+=c
     const code=new URL(JSON.parse(data).link).hash
     if(!/^#invite=[\w-]{43}$/.test(code))return fail(502)
     const link=external+'/'+code,qr=new QR(-1,0);qr.addData(link);qr.make()
     res.writeHead(200,h).end(JSON.stringify({link,qr:qr.modules}));return
    }
    res.writeHead(r.statusCode,h);r.on('error',()=>res.destroy());r.pipe(res)
   }catch{fail(502)}
  })
  out.setTimeout(15000,()=>out.destroy());out.on('error',()=>fail(502));out.end(Buffer.concat(body))
 }catch{fail(400)}
})
server.on('upgrade',(req,s,head)=>{
 s.on('error',()=>s.destroy())
 if(req.method!=='GET'||req.url!=='/live'||req.headers.host!==host||req.headers.origin!==external||req.headers.upgrade?.toLowerCase()!=='websocket'||req.headers['sec-websocket-version']!=='13'||!req.headers['sec-websocket-key'])return s.destroy()
 const out=https.request(options(req,true))
 out.on('error',()=>s.destroy());out.on('response',r=>{r.resume();s.destroy()})
 const timeout=setTimeout(()=>{out.destroy();s.destroy()},10000)
 out.on('upgrade',(r,peer,extra)=>{
  clearTimeout(timeout)
  peer.on('error',()=>s.destroy());s.on('close',()=>peer.destroy());peer.on('close',()=>s.destroy())
  if(s.destroyed){peer.destroy();return}
  s.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Accept: '+r.headers['sec-websocket-accept']+'\r\n\r\n')
  if(extra.length)s.write(extra);if(head.length)peer.write(head)
  s.pipe(peer).pipe(s)
 })
 out.end()
})
server.maxConnections=150
server.listen(9080,'127.0.0.1')
