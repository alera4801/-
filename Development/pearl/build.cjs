const fs=require('fs'),read=p=>fs.readFileSync(p,'utf8'),write=(p,s)=>fs.writeFileSync(p,s)
let s=read('before.mjs')
function sub(x,y){if(!s.includes(x))throw Error(x);s=s.replace(x,()=>y)}
sub("const video=kind==='video',duration","const photo=kind==='image',video=kind==='video',duration")
sub("!['audio','video'].includes(kind)||!['webm','mp4'].includes(container)","(photo?container!=='jpeg'||duration!==1:!['audio','video'].includes(kind)||!['webm','mp4'].includes(container))")
sub("(container==='webm'?payload", "(photo?payload.readUInt16BE(0)!==0xffd8||payload.readUInt16BE(payload.length-2)!==0xffd9:container==='webm'?payload")
sub("video?'Видеокружок':'Голосовое сообщение'","photo?'Фото':video?'Видеокружок':'Голосовое сообщение'")
write('../server.mjs',s)
for(const path of ['web/rooms.js','assets/rooms.js','AndroidManifest.xml','build.ps1']){
 const base=path.startsWith('web')?'../':'../android/'
 s=read(base+'button/'+path)
 if(path.endsWith('rooms.js')){
 sub('held=true;toggle(true)', 'held=true;closePearls();toggle(true)')
 sub('picker(i);const sendBtn','picker(i);pearlTools(i);const sendBtn')
 sub('else el.textContent=v;', 'else pearlText(el,v);')
 sub('const el=mediaRow(m,i)',"const el=m[12]==='image'?pearlPhoto(m,i):mediaRow(m,i)")
 sub("if(closeFan())return","if(closeFan())return\n if(closePearls())return")
 sub("recorderUI?.exit();stopMedia();closeFan()", "recorderUI?.exit();stopMedia();closeFan();closePearls()")
 s+='\n'+read('extra.js')+read('photo.js')+'\ndocument.head.appendChild(document.createElement("style")).textContent='+JSON.stringify(read('extra.css'))+';\n'
 }else s=s.replace('versionCode="23"','versionCode="24"').replaceAll('0.13-button','0.13-pearl')
 write(base+'pearl/'+path,s)
}



