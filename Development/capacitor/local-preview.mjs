import {readFileSync,writeFileSync} from 'node:fs'
// Generated configs only. A normal cap sync restores the bundled offline app.
for (const path of ['android/app/src/main/assets','ios/App/App']) {
  const file=path+'/capacitor.config.json'
  const config=JSON.parse(readFileSync(file,'utf8'))
  if(config.appId!=='ru.volna.preview') throw Error('Unexpected app ID')
  config.server={url:'http://127.0.0.1:8787',cleartext:true}
  writeFileSync(file,JSON.stringify(config,null,2))
}
