import {execFileSync} from 'node:child_process'
import {get} from 'node:https'
import {X509Certificate} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {isIPv4} from 'node:net'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const binding=execFileSync('docker',['compose','-p','volna','-f','../../Server/compose.yaml','port','proxy','8443'],{encoding:'utf8'}).trim()
const [ip,port]=binding.split(':')
if(!isIPv4(ip)||! /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)||port!=='8443')throw Error('Expected private IPv4 binding for proxy:8443')
const url='https://'+binding
const ca=new X509Certificate(readFileSync('../../Versions/0.13/volna-public-ca.der'))
if(!ca.ca)throw Error('Expected public CA')
await new Promise((resolve,reject)=>{
  const req=get(url,{ca:ca.toString()},res=>{
    res.resume()
    if(res.statusCode!==200||!res.socket.authorized)return reject(Error('LAN verification failed'))
    resolve()
  })
  req.setTimeout(8000,()=>req.destroy(Error('LAN timeout')))
  req.on('error',reject)
})
for(const dir of ['android/app/src/main/assets','ios/App/App']){
  const file=dir+'/capacitor.config.json'
  const config=JSON.parse(readFileSync(file,'utf8'))
  if(config.appId!=='ru.volna.preview')throw Error('Unexpected app ID')
  config.server={url,cleartext:false}
  writeFileSync(file,JSON.stringify(config,null,2))
}
const res='android/app/src/lan/res'
mkdirSync(res+'/xml',{recursive:true})
mkdirSync(res+'/raw',{recursive:true})
writeFileSync(res+'/raw/volna_lan.der',ca.raw)
writeFileSync(res+'/xml/volna_lan.xml',`<network-security-config>
  <base-config cleartextTrafficPermitted="false"/>
  <domain-config cleartextTrafficPermitted="false">
    <domain>${ip}</domain>
    <trust-anchors><certificates src="@raw/volna_lan"/></trust-anchors>
  </domain-config>
</network-security-config>`)
console.log('Verified LAN HTTPS',url)
