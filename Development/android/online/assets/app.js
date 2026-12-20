document.querySelector("#join > svg")?.replaceWith(document.createRange().createContextualFragment("<svg style=\"width:76px;height:76px;color:#35dfdd\" viewBox=\"0 0 128 128\" aria-hidden=\"true\" fill=\"currentColor\"><path d=\"M25 117C-11 71 16 15 62 12C111 7 135 75 91 85C115 60 88 34 64 43C33 54 37 96 67 110Q46 105 25 117ZM124 78C113 115 65 119 54 83C45 54 85 43 91 64C95 78 76 82 78 70Q79 67 83 68C78 60 64 72 77 84C91 97 113 89 124 78Z\"/></svg>"));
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
 if(user){location.replace('/rooms.html');return}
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
