import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {randomBytes,verify,createPublicKey} from 'node:crypto'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const primary=JSON.parse(readFileSync('android/app/src/main/assets/capacitor.config.json')).server.url
if(!/^https:\/\/[a-z0-9.-]+\.ts\.net$/.test(primary))throw Error('Run online setup first')
const backup='https://'+execFileSync('docker',['exec','volna-fallback-gateway','printenv','PUBLIC_HOST'],{encoding:'utf8'}).trim()
if(!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(backup))throw Error('Unexpected backup')
const key=execFileSync('docker',['exec','volna-fallback-gateway','cat','/tmp/public.der'])
const nonce=randomBytes(16).toString('hex')
const proof=await fetch(backup+'/route/'+nonce,{redirect:'error',signal:AbortSignal.timeout(10000)})
if(!proof.ok||!verify('sha256',Buffer.from(new URL(backup).host+'|'+nonce),
 createPublicKey({key,format:'der',type:'spki'}),Buffer.from(await proof.arrayBuffer())))throw Error('Unverified route')
const data=JSON.stringify({cloudflare:backup,tailscale:primary,spki:key.toString('base64')})
for(const path of ['android/app/src/main/assets/public','ios/App/App/public'])writeFileSync(path+'/routes.json',data)
console.log('Verified Cloudflare gateway identity')
await import('./mobile.mjs')
