const fs=require('fs'),read=p=>fs.readFileSync(p,'utf8'),write=(p,s)=>fs.writeFileSync(p,s)
const dst='../android/bubble/',src='../android/media/'
for(const [a,b] of [['../media/web/','web/'],[src+'assets/',dst+'assets/']]){
 let s=read(a+'rooms.js')
 function sub(x,y){if(!s.includes(x))throw Error(x);s=s.replace(x,()=>y)}
 sub("function panel(title,content){","function panel(title,content){\n sheet.classList.remove('profileDrawer');sheet.removeAttribute('tabindex');")
 sub(" showIdentity();"," mountDrawer();showIdentity();")
 sub("save();ping();sheet.close()","save();ping();$('#tone span').textContent=sound?'Выключить звук':'Включить звук'")
 sub('aria-label="Волна"','aria-label="Волна · Открыть профиль" aria-haspopup="dialog"')
 sub("if(!on) $('.logo').onclick=menu;", "if(!on) $('.logo').onclick=menu;")
 s+='\n'+(b==='web/'?read('panel.js'):read('panel.js').replace('tone:', 'pushSettings:').replace('out:', "tone:'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12',out:"))+'\ndocument.head.appendChild(document.createElement("style")).textContent='+JSON.stringify(read('panel.css'))+';\n'
 sub("menu();hint('Профиль сохранён')","menu();const ok=document.createElement('div');ok.className='profileSaved';ok.setAttribute('role','status');sheet.querySelector('.drawerTech').before(ok);ok.textContent='Профиль сохранён';setTimeout(()=>ok.remove(),2200)")
 write(b+'rooms.js',s)
}
for(const f of ['AndroidManifest.xml','build.ps1'])write(dst+f,read(src+f).replace('versionCode="19"','versionCode="21"').replaceAll('0.13-media','0.13-bubble'))
for(const f of ['spiral_vector','mono']){
 const p='res/drawable/'+f+'.xml'
 write(dst+p,read(src+p).replace('translateX="56" android:translateY="56"','translateX="55" android:translateY="57"').replace('#35DFDD','#042F40'))
}
write(dst+'res/values/colors.xml','<resources><color name="sea">#48E3DD</color></resources>')
write(dst+'res/drawable/lagoon.xml','<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle"><gradient android:angle="315" android:startColor="#8AF7EA" android:centerColor="#41DED9" android:endColor="#18B8CA"/></shape>')
for(const n of [26,33]){
 const p='res/mipmap-anydpi-v'+n+'/launcher.xml'
 write(dst+p,read(src+p).replace('@color/sea','@drawable/lagoon'))
}





