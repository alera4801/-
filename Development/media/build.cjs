const fs=require('fs')
const read=f=>fs.readFileSync(f,'utf8'), write=(f,s)=>fs.writeFileSync(f,s)
const src='../android/profile',dst='../android/media'
const icons={fish:read('../../Assets/Approved/assets/voice-message.svg')}
for(const mode of ['send','voice','video'])for(const suffix of ['','-secondary']){
 const k=mode+suffix
 icons[k]='data:image/svg+xml;base64,'+fs.readFileSync('../../Assets/Approved/mode-picker/'+k+'.svg').toString('base64')
}
for(const dir of ['web',dst+'/out/dex',dst+'/out/classes'])fs.mkdirSync(dir,{recursive:true})
for(const [folder,from] of [['web','base'],[dst+'/assets',src+'/assets']]){
 fs.cpSync(from,folder,{recursive:true})
 let s=read(from+'/rooms.js')
 function sub(a,b){if(!s.includes(a))throw Error(a);s=s.replace(a,()=>b)}
 const end=s.indexOf('window.openRequested=()=>')
 s=s.slice(0,s.indexOf('function bindVoice('))+s.slice(end===-1?s.indexOf('const directory=new Map'):end)
 sub('!own&&!(s.category?p.viewedbyme:p.seen)])','!own&&!(s.category?p.viewedbyme:p.seen),p.media,p.duration])')
 sub('mine&&m[3]==null','mine&&!m[12]&&m[3]==null')
 sub(" box.replaceChildren();\n if(!state[i].m.length)"," const nodes=[];\n if(!state[i].m.length)")
 sub(' for(const m of state[i].m){',' for(const m of state[i].m){\n  if(m[12]&&!m[5]){nodes.push(renderMedia(m,i));continue}')
 sub('  box.append(el)\n }','  nodes.push(el)\n }\n if(!nodes.length)nodes.push(box.firstChild);reconcileMessages(nodes)')
 sub('function changeScreen(){','function changeScreen(){\n recorderUI?.exit();stopMedia();closeFan()')
 sub('window.volnaBack=()=>{','window.volnaBack=()=>{\n if(closeFan())return\n if(recorderUI){recorderUI.exit();return}')
 sub('if(!drag?.locked&&performance.now()>blockedTap)', 'if(!drag?.locked&&performance.now()>blockedTap)')
 sub('if(sheet.open)return;audio();let a=field','if(sheet.open||recorderUI)return;audio();let a=field')
 sub('button:not(.msg)','button:not(.msg),.clipRecorder,.clipMsg input')
 sub('const rootView=', 'const rootView=')
 s+='\nconst approved='+JSON.stringify(icons)+'\n'+read('record.js')+'\n'+read('player.js')+'\ndocument.head.appendChild(document.createElement("style")).textContent='+JSON.stringify(read('media.css'))+';\n'
 write(folder+'/rooms.js',s)
}
fs.cpSync(src+'/res',dst+'/res',{recursive:true})
let java=read(src+'/Main.java')
java=java.slice(0,java.indexOf('   public void onPermissionRequest('))+read('permission.inc')+'\n'+java.slice(java.indexOf('   public void onPermissionRequestCanceled'))
java=java.replace('if(states.length>0&&states[0]==PackageManager.PERMISSION_GRANTED)pending.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});', 'boolean ok=states.length>0&&inChat;for(int state:states)ok&=state==PackageManager.PERMISSION_GRANTED;\n   if(ok)pending.grant(pending.getResources());')
write(dst+'/Main.java',java)
write(dst+'/NotifyService.java',read(src+'/NotifyService.java'))
write(dst+'/AndroidManifest.xml',read(src+'/AndroidManifest.xml').replace('versionCode="18"','versionCode="19"').replace('0.13-profile','0.13-media').replace('<uses-feature android:name="android.hardware.microphone"',`<uses-permission android:name="android.permission.CAMERA"/>
<uses-feature android:name="android.hardware.camera" android:required="false"/>
<uses-feature android:name="android.hardware.camera.autofocus" android:required="false"/>
<uses-feature android:name="android.hardware.camera.any" android:required="false"/>
<uses-feature android:name="android.hardware.microphone"`))
write(dst+'/build.ps1',read(src+'/build.ps1').replace('Volna-0.13-profile.apk','Volna-0.13-media.apk'))
