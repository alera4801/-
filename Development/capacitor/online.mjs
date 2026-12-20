import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const status=execFileSync('docker',['exec','volna-funnel','tailscale','funnel','status'],{encoding:'utf8'})
const urls=new Set(status.match(/https:\/\/[a-z0-9.-]+\.ts\.net(?=[:/\s]|$)/gi))
if(urls.size!==1)throw Error('Expected one Funnel origin')
const [url]=urls
const page=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12000)})
if(page.status!==200||!(await page.text()).includes('id="auth"'))throw Error('Volna sign-in unavailable')
for(const dir of ['android/app/src/main/assets','ios/App/App']){
  const file=dir+'/capacitor.config.json'
  const config=JSON.parse(readFileSync(file,'utf8'))
  if(config.appId!=='ru.volna.preview')throw Error('Unexpected app ID')
  config.server={url,cleartext:false}
  writeFileSync(file,JSON.stringify(config,null,2))
}
console.log('Verified online HTTPS for Android and iOS')
