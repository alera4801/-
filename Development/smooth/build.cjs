const fs=require('fs'),read=p=>fs.readFileSync(p,'utf8').replaceAll('\r',''),write=(p,s)=>fs.writeFileSync(p,s)
const dst='../android/smooth/',src='../android/bubble/'
for(const [a,b] of [['../bubble/web/','web/'],[src+'assets/',dst+'assets/']]){
 let s=read(a+'rooms.js')
 function sub(x,y){if(!s.includes(x))throw Error(x);s=s.replace(x,()=>y)}
 function span(x,y,z){const i=s.indexOf(x),j=s.indexOf(y,i);if(i<0||j<0)throw Error(x);s=s.slice(0,i)+z+s.slice(j)}
 sub('function clearMotion(){','const appearing=[]\nfunction clearMotion(){\n for(const a of appearing.splice(0))a.cancel()')
 span(" rootView.style.boxShadow='-12px 0 34px #00131d59'\n startMotion(rootView.clientWidth","\n}",read('motion.inc'))
 const ask=b==='web/'?'':`const access=window.prompt('volna-record',kind)
   if(access!=='ok'){
    exit();hint(access==='mic'?'Android не разрешил микрофон':access==='camera'?'Android не разрешил камеру':'Запрос разрешений отменён');return
   }
   if(document.hidden)await new Promise(resolve=>{const show=()=>{if(!document.hidden){document.removeEventListener('visibilitychange',show);resolve()}};document.addEventListener('visibilitychange',show)})
   if(done)return`
 span('  try{\n   if(!window.MediaRecorder||!navigator.mediaDevices)', '   rec.ondataavailable=',read('start.inc').replace('/*nativePermission*/',ask))
 sub("blob=new Blob(vars,{type:mimeType})","blob=new Blob(vars,{type:vars[0]?.type||rec.mimeType||mimeType})")
 sub("cam=s;preview.muted=true;preview.srcObject=s;await preview.play()", "cam=s;preview.muted=true;preview.srcObject=s;try{await preview.play()}catch(err){s.getTracks().forEach(t=>t.stop());throw err}")
 sub("rec.onerror=()=>{if(!done){exit();hint('Не удалось записать сообщение')}}", "rec.onerror=e=>{if(!done){exit();hint('Сбой записи · '+(e.error?.name||'MediaRecorder'))}}")
 span('  }catch(err){console.error(err);if(done)return;release();exit();hint(video?', '\n }\n let autoSend',`  }catch(err){
   if(done)return
   exit()
   const info={NotAllowedError:'Доступ заблокирован',NotReadableError:'Устройство занято или недоступно',NotFoundError:'Устройство не найдено',NotSupportedError:'Нет поддержки в браузере или WebView',OverconstrainedError:'Не подходят параметры камеры',SecurityError:'Ограничение безопасности',AbortError:'Запуск прерван'}
   hint(stage+' · '+(info[err.name]||err.name||'Ошибка'))
  }`)
 write(b+'rooms.js',s)
}
let j=read(src+'Main.java').replace(' PermissionRequest pending;',read('native.inc')+' PermissionRequest pending;')
.replace('   public void onPermissionRequest(',read('prompt.inc')+'   public void onPermissionRequest(')
.replace('if(!inChat||!trusted(r.getOrigin())','if(!chatPage()||!trusted(r.getOrigin())')
.replace('if(code==7&&pending!=null)', 'if(code==9)finishCapturePrompt();\n  if(code==7&&pending!=null)')
.replace('states.length>0&&inChat','states.length>0&&chatPage()')
.replace('onDestroy(){finishPhoto','onDestroy(){if(capturePrompt!=null){capturePrompt.cancel();capturePrompt=null;}finishPhoto')
.replace('w.setJavaScriptEnabled(true);','w.setMediaPlaybackRequiresUserGesture(false);w.setJavaScriptEnabled(true);')
.replace('"volna.tail6f9345.ts.net".equals(uri.getEncodedAuthority())','"volna.tail6f9345.ts.net".equals(uri.getHost())&&uri.getUserInfo()==null&&(uri.getPort()==-1||uri.getPort()==443)')
write(dst+'Main.java',j)
for(const f of ['AndroidManifest.xml','build.ps1'])write(dst+f,read(src+f).replace('versionCode="21"','versionCode="22"').replaceAll('0.13-bubble','0.13-smooth').replace('<uses-permission android:name="android.permission.RECORD_AUDIO"/>','<uses-permission android:name="android.permission.RECORD_AUDIO"/>\n<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS"/>'))

