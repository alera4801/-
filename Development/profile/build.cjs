const fs=require('fs')
const read=f=>fs.readFileSync(f,'utf8')
const write=(f,s)=>fs.writeFileSync(f,s)
const path='M23 118C11 106 5 90 5 72C5 37 32 9 68 9C99 9 119 31 119 57C119 75 107 88 90 88C103 80 106 67 100 56C94 43 79 38 66 43C48 50 39 70 46 88C50 99 59 107 72 112C53 108 37 110 23 118ZM124 77C118 99 100 110 82 106C64 102 53 89 53 75C53 63 62 53 75 53C86 53 94 61 94 70C94 78 89 82 84 81C80 81 77 78 78 74C79 71 82 70 85 71C83 65 73 66 71 74C68 85 80 94 94 94C105 94 116 88 124 77Z'
const svg='<svg aria-hidden="true" viewBox="0 0 128 128" fill="currentColor"><path d="'+path+'"/></svg>'
const logo=svg.replace('<svg ','<svg style="width:76px;height:76px;color:#35dfdd;shape-rendering:geometricPrecision" ')
write('../../Assets/Logos/volna-smooth.svg',svg.replace('currentColor','#35dfdd'))
const dest='../android/profile'
fs.mkdirSync(dest+'/out/classes',{recursive:true});fs.mkdirSync(dest+'/out/dex',{recursive:true});fs.mkdirSync(dest+'/assets',{recursive:true})
for(const folder of ['web',dest+'/assets']){
 const android=folder!=='web',src=android?'../android/push/assets':'base'
 fs.mkdirSync(folder,{recursive:true})
 let js=read(src+'/rooms.js')
 function sub(a,b){if(!js.includes(a))throw Error(a);js=js.replace(a,()=>b)}
 js=js.replace(/<svg viewBox="0 0 128 128"[^>]*><path d="M25 [^"]+"\/><\/svg>/g,()=>svg)
 if(js.includes('M25 117C-11'))throw Error('old wave')
 js=js.replace(/,pic=i=>.*?;\r?\n/,()=>",pic=i=>{const s=state[i];return s.category?'<span class=\"pic\">'+safeName(initials(data[i][0]))+'</span>':portrait(directory.get(s.id))};\n")
 sub(' me=x.me',' me=x.me;updateDirectory(x)')
 sub("if(!data[i][0].toLowerCase().includes(q))return;", "if(!data[i][0].toLowerCase().includes(q)&&!(directory.get(s.id)?.username&&('@'+directory.get(s.id).username).toLowerCase().includes(q)))return;")
 sub("box.append(b)});if(!box.children.length)", "box.append(b)});drawPortraits();if(!box.children.length)")
 sub("function status(){","function status(){\n drawPortraits()")
 sub("ready=true;render();dock();","ready=true;render();dock();entrance();")
 sub('<p id="account"></p><p id="role"></p>','<div id="identity"><span id="profileFace"></span><div><p id="account"></p><p id="profileTag"></p><p id="role"></p></div></div><button id="editProfile">Редактировать профиль</button><p id="networkInfo"></p>')
 js=js.replace(/ \$\('#account'\)\.textContent=me\.name;.*\n/," showIdentity();$('#networkInfo').textContent=live?'В сети · WebSocket подключён':'Резервная синхронизация'\n")
 sub("На втором устройстве нужны домашняя сеть и сертификат сервера.","Передайте ссылку только приглашённому человеку.")
 sub('if(i>=0)speaker();','if(i>=0){speaker();bindContact()}')
 sub('  history.back();return','  leaveChat();return')
 sub('const open=()=>messageMenu(i,m);','const open=()=>{if(!drag?.locked&&performance.now()>blockedTap)messageMenu(i,m)};')
 sub('el.onpointerup=el.onpointercancel','el.onpointermove=e=>{if(drag?.locked)clear()};el.onpointerup=el.onpointercancel')
 js=js.slice(0,js.indexOf('let stopFlight='))+read('movement.js')+'\n'+js.slice(js.indexOf('onhashchange='))
 js="document.head.appendChild(document.createElement('style')).textContent="+JSON.stringify(read('profile.css'))+";\n"+js+'\n'+read('profile.js')
 write(folder+'/rooms.js',js)
 let login=read(src+'/app.js')
 login=login.slice(login.indexOf('const $=s=>'))
 login='document.querySelector("#join > svg")?.replaceWith(document.createRange().createContextualFragment('+JSON.stringify(logo)+'));\n'+login
 login=login.replace("if(user){location.replace('/rooms.html');return}",`if(user){
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.body.animate){
    await document.body.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-8px)'}],{duration:175,easing:'ease-in',fill:'forwards'}).finished.catch(()=>{})
   }
   location.replace('/rooms.html');return
  }`)
 write(folder+'/app.js',login)
 write(folder+'/index.html',read('base/index.html').replace(/<svg style=.*?<\/svg>/,()=>logo))
 for(const f of ['rooms.html','style.css'])write(folder+'/'+f,read('base/'+f))
 if(android)fs.copyFileSync(src+'/fish.svg',folder+'/fish.svg')
}
const src='../android/push/'
fs.cpSync(src+'res',dest+'/res',{recursive:true})
for(const [file,color] of [['mono','#FFFFFF'],['spiral_vector','#35DFDD']]){
 write(dest+'/res/drawable/'+file+'.xml','<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="240" android:viewportHeight="240"><group android:translateX="56" android:translateY="56"><path android:fillColor="'+color+'" android:pathData="'+path+'"/></group></vector>')
}
for(const v of [26,33]){
 const f=dest+'/res/mipmap-anydpi-v'+v+'/launcher.xml'
 write(f,read(f).replace('@drawable/spiral','@drawable/spiral_vector'))
}
write(dest+'/AndroidManifest.xml',read(src+'AndroidManifest.xml').replace('versionCode="17"','versionCode="18"').replace('0.13-push','0.13-profile').replace('Волна · Спираль','Волна'))
write(dest+'/NotifyService.java',read(src+'NotifyService.java'))
write(dest+'/Main.java',read(src+'Main.java').replace(' WebView web;',read('photo.inc')+'\n WebView web;').replace('   public void onPermissionRequest(',read('picker.inc')+'\n   public void onPermissionRequest(').replace('onDestroy(){web.destroy()', 'onDestroy(){finishPhoto(null);web.destroy()'))
write(dest+'/build.ps1',read(src+'build.ps1').replace('Volna-Spiral-0.13-push.apk','Volna-0.13-profile.apk'))


