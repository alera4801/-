// Standalone companion for the existing gateway. No access to Docker or DB.
import {readFileSync,writeFileSync,symlinkSync} from 'node:fs'
import {createPrivateKey,createPublicKey,generateKeyPairSync,sign,X509Certificate} from 'node:crypto'
import {get} from 'node:https'
const host=process.env.PUBLIC_HOST
if(!/^[a-z0-9-]+\.trycloudflare\.com$/.test(host))throw Error('Invalid fallback host')
function signingPair(){
 if(!process.env.ROUTE_KEY_FILE)return generateKeyPairSync('ec',{namedCurve:'prime256v1'})
 const privateKey=createPrivateKey(readFileSync(process.env.ROUTE_KEY_FILE))
 return {privateKey,publicKey:createPublicKey(privateKey)}
}
const pair=signingPair()
writeFileSync('/tmp/public.der',pair.publicKey.export({type:'spki',format:'der'}))
const ca=new X509Certificate(readFileSync('/ca.der')).toString()
const upstream=process.env.UPSTREAM
if(!/^192\.168\.\d+\.\d+:8443$/.test(upstream))throw Error('Invalid LAN binding')
globalThis.prove=(req,res)=>{
 const nonce=req.url.slice('/route/'.length)
 if(req.method!=='GET'||!/^[a-f0-9]{32}$/.test(nonce)){res.writeHead(400);res.end();return}
 const check=get('https://'+upstream+'/',{ca,timeout:4000},r=>{
   r.resume()
   if(r.statusCode!==200)return check.destroy(Error('Upstream'))
   res.writeHead(200,{'Cache-Control':'no-store','Content-Type':'application/octet-stream'})
   res.end(sign('sha256',Buffer.from(host+'|'+nonce),pair.privateKey))
 })
 check.on('timeout',()=>check.destroy(Error('timeout')))
 check.on('error',()=>{if(!res.headersSent){res.writeHead(503);res.end()}})
}
let source=readFileSync('/base/gateway.mjs','utf8')
function patch(marker,replacement){
 if(source.split(marker).length!==2)throw Error('Unexpected base gateway')
 source=source.replace(marker,()=>replacement)
}
patch(source.split('\n').find(line=>line.includes('Expected Funnel hostname')),'')
patch("const upstream='192.168.1.56:8443'","const upstream=process.env.UPSTREAM")
patch("hostname:'192.168.1.56'","hostname:upstream.split(':')[0]")
patch('if(req.headers.host!==host)return fail(403)',"if(req.headers.host!==host)return fail(403)\n if(req.url.startsWith('/route/'))return globalThis.prove(req,res)")
symlinkSync('/base/qr','/tmp/qr','dir')
writeFileSync('/tmp/relay.mjs',source)
await import('file:///tmp/relay.mjs')
