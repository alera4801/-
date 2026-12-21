document.querySelector("#join > svg")?.replaceWith(document.createRange().createContextualFragment("<svg style=\"width:76px;height:76px;color:#35dfdd;shape-rendering:geometricPrecision\" aria-hidden=\"true\" viewBox=\"0 0 128 128\" fill=\"currentColor\"><path d=\"M23 118C11 106 5 90 5 72C5 37 32 9 68 9C99 9 119 31 119 57C119 75 107 88 90 88C103 80 106 67 100 56C94 43 79 38 66 43C48 50 39 70 46 88C50 99 59 107 72 112C53 108 37 110 23 118ZM124 77C118 99 100 110 82 106C64 102 53 89 53 75C53 63 62 53 75 53C86 53 94 61 94 70C94 78 89 82 84 81C80 81 77 78 78 74C79 71 82 70 85 71C83 65 73 66 71 74C68 85 80 94 94 94C105 94 116 88 124 77Z\"/></svg>"));
const $=s=>document.querySelector(s);
for(let n=0;n<36;n++){
 const b=document.createElement('div'),h=n%3?100:38+Math.random()*45,t=(26+Math.random()*12)*h/100;
 b.className='current';b.style.cssText='left:'+Math.random()*98+'%;height:'+h+'%;--time:'+t+'s;--offset:-'+Math.random()*t+'s;--r:'+(2+Math.random()*5)+'px;--dx:'+(Math.random()*44-22)+'px';
 $('.currents').append(b)
}
let code=location.hash.slice(1).startsWith('invite=')?location.hash.slice(8):''
if(location.hash)history.replaceState(null,'','/')
async function api(endpoint,payload={}){
 const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
 const result=await r.json()
 if(!r.ok)throw Error(result.error||'Ошибка подключения')
 return result
}
function error(e){$('#status').textContent=e.message}
async function render(){
 const {user}=await api('/me')
 $('#status').textContent=''
 $('#profile').hidden=!user;$('#auth').hidden=!!user
 if(user){
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.body.animate){
    await document.body.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-8px)'}],{duration:175,easing:'ease-in',fill:'forwards'}).finished.catch(()=>{})
   }
   location.replace('/rooms.html');return
  }
 $('#ticketBtn').hidden=!!code;$('#who').hidden=false
 $('#name').placeholder=code?'Имя для входа':'Для администратора можно оставить пустым'
 $('#title').textContent=code?'Создать профиль':'Вход в «Волну»'
 $('#subtitle').textContent=code?'Запомни имя и пароль для входа в приложение.':'Введи имя и пароль. Администратор может оставить имя пустым.'
 for(const id of ['#again','#hint'])$(id).hidden=!code
 $('#name').required=$('#confirm').required=!!code
 $('#pass').autocomplete=code?'new-password':'current-password'
 $('#submit').textContent=code?'Зарегистрироваться':'Войти'
}
$('#auth').onsubmit=async e=>{
 e.preventDefault()
 if(code&&$('#pass').value!==$('#confirm').value){error(Error('Пароли не совпадают.'));return}
 $('#submit').disabled=true
 try{
 await api(code?'/register':'/login',{code,name:$('#name').value,password:$('#pass').value})
 $('#auth').reset();code='';await render()
 }catch(e){error(e)}finally{$('#submit').disabled=false}
}
$('#logout').onclick=async()=>{try{await api('/logout');await render()}catch(e){error(e)}}
render().catch(error)

$('#ticketBtn').onclick=()=>{$('#paste').hidden=!$('#paste').hidden;if(!$('#paste').hidden)$('#ticket').focus()}
$('#redeem').onclick=()=>{
 try{
  const u=new URL($('#ticket').value.trim())
  if(u.origin!==location.origin||!/^#invite=[a-zA-Z0-9_-]{43}$/.test(u.hash))throw Error()
  code=u.hash.slice(8);$('#ticket').value='';$('#paste').hidden=true;render().catch(error)
 }catch{$('#status').textContent='Нужна ссылка от этого сервера.'}
}

for(const input of [$('#pass'),$('#confirm')]){
 const toggle=document.createElement('button')
 toggle.type='button'
 function reveal(show){
  input.type=show?'text':'password'
  toggle.setAttribute('aria-label',show?'Скрыть пароль':'Показать пароль')
  toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>'+(show?'<path d="M3 3L21 21"/>':'')+'</svg>'
 }
 toggle.onpointerdown=e=>e.preventDefault()
 toggle.onclick=()=>reveal(input.type==='password')
 input.form.addEventListener('reset',()=>reveal(false))
 document.addEventListener('visibilitychange',()=>{if(document.hidden)reveal(false)})
 input.after(toggle);reveal(false)
}
window.volnaBack=()=>{
 if(!$('#paste').hidden){$('#paste').hidden=true;return true}
 if(!code)return false
 code='';$('#auth').reset();render().catch(error);return true
}
