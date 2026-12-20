const fs=require('fs')
const read=p=>fs.readFileSync(p,'utf8')
const write=(p,s)=>fs.writeFileSync('assets/'+p,s)
const wave='<svg viewBox="0 0 128 128" aria-hidden="true" fill="currentColor"><path d="M25 117C-11 71 16 15 62 12C111 7 135 75 91 85C115 60 88 34 64 43C33 54 37 96 67 110Q46 105 25 117ZM124 78C113 115 65 119 54 83C45 54 85 43 91 64C95 78 76 82 78 70Q79 67 83 68C78 60 64 72 77 84C91 97 113 89 124 78Z"/></svg>'
let js=read('../public/rooms.js')
function sub(a,b){if(!js.includes(a))throw Error(a);js=js.replace(a,()=>b)}
sub("b.querySelector('.sub').textContent=(m[1]&&!m[5]?'Вы: ':'')+m[0];","b.dataset.chat=s.id;const preview=b.querySelector('.sub');preview.dataset.preview=(m[1]&&!m[5]?'Вы: ':'')+m[0];showPreview(b);")
sub("function status(){",`function showPreview(row){
 const el=row.querySelector('.sub'),busy=live&&typing.get(row.dataset.chat)>Date.now()
 el.textContent=busy?'Печатает…':el.dataset.preview
 el.classList.toggle('busy',busy)
}
function status(){
 if(active<0)box.querySelectorAll('.row[data-chat]').forEach(showPreview)`)
sub("if(active>=0&&m.author===state[active].id)typing.delete(m.author)","if(m.dest===me?.id)typing.delete(m.author)")
sub("if(x.type==='full'){live=true;","if(x.type==='full'){typing.clear();live=true;")
js=js.replace(/<svg viewBox="0 0 40 24">.*?<\/svg>/g,()=>wave)
sub('<i></i> ВОЛНА',wave+' ВОЛНА')
js=js.replace(/ const wave='<path[^\n]*\n b\.innerHTML=.*?;\r?\n/," b.innerHTML='"+wave+"';\n")
if(js.includes('M1 17C10 2'))throw Error('button')
sub('id="send" disabled aria-label="Отправить"','id="send" aria-label="Отправить. Удерживайте для выбора формата" aria-haspopup="dialog"')
sub("field.oninput=()=>sendBtn.disabled=!field.value.trim();","bindVoice(sendBtn,field);")
sub("launch(sendBtn);sendBtn.disabled=true;","launch(sendBtn);")
sub("e.preventDefault();audio();let a=field","e.preventDefault();if(sheet.open)return;audio();let a=field")
write('rooms.js','document.head.appendChild(document.createElement("style")).textContent='+JSON.stringify(read('voice.css'))+';\n'+js+'\n'+read('voice.js'))
write('rooms.html',read('../public/rooms.html').replace('</style><div id="notice">','</style><div id="notice">').replace('<script src="/rooms.js">','<style>'+read('voice.css')+'</style><script src="/rooms.js">'))
write('index.html',read('../public/index.html').replace(/<svg aria-hidden="true".*?<\/svg>/,wave.replace('<svg ','<svg style="width:76px;height:76px;color:#35dfdd" ')))
write('app.js', 'document.querySelector("#join > svg")?.replaceWith(document.createRange().createContextualFragment('+JSON.stringify(wave.replace('<svg ', '<svg style="width:76px;height:76px;color:#35dfdd" '))+'));\n'+read('../public/app.js'))
for(const f of ['style.css'])write(f,read('../public/'+f))
fs.copyFileSync('../../Assets/Icons/voice-message.svg','assets/fish.svg')

