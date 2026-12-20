const pearls=['😂','😎','🤤','😵‍💫','😭','🤩','🤒','😬','🙄','🤐','😈','🥳']
const pearlNames=['До слёз','Круто','Слюнки','Голова кругом','Плачу','Восторг','Болею','Неловко','Закатываю глаза','Молчу','Хитрость','Праздник']
function pearlFace(i){
 const path=(d,c='currentColor',fill='none')=>'<path d="'+d+'" stroke="'+c+'" fill="'+fill+'"/>'
 const drop=path('M16 53Q1 58 5 66Q12 73 16 53Z','#30e7ff','#0bc1ef')
 const brow=path('M25 29Q31 23 37 25')
 const eye=path('M23 38Q31 32 39 38Q38 54 31 54T23 38Z','currentColor','currentColor')+path('M32 38v4','#082537')
 const pair=x=>x+'<g transform="translate(100 0) scale(-1 1)">'+x+'</g>'
 const grin=path('M31 62Q50 69 69 62Q65 83 50 83T31 62Z')
 const smile=path('M32 67Q50 84 68 67')
 const sad=path('M37 73Q50 59 63 73')
 const shut=path('M21 42Q30 51 39 42')
 const art=[
 pair(brow+path('M25 38L39 44L25 50')+drop)+grin,
 pair(brow+path('M16 37H46Q45 57 30 55Q19 55 16 37Z','currentColor','#03111e')+path('M25 49L34 40','#829aa6'))+path('M46 39H54')+smile,
 pair(brow+shut)+path('M40 66a10 6 0 1 0 20 0a10 6 0 1 0-20 0')+path('M57 69Q55 87 63 84T57 69Z','#28e1ff','#09c8ff'),
 pair(path('M21 29L34 23M31 47Q35 40 29 40C18 40 23 56 34 52S40 29 27 33Q14 37 20 49'))+path('M33 68Q40 58 49 68T67 68'),
 pair(path('M22 30Q31 29 38 22M20 45Q30 34 40 45')+path('M27 43L22 72L30 75L32 43Z','#14e8ff','#00c9fb'))+sad,
 pair(brow+path('M30 30L34 38L43 39L36 46L38 55L30 50L22 55L24 46L17 39L26 38Z','#ffda20','#ffed44'))+grin,
 pair(eye)+sad+path('M64 69L84 58','#fff5dc')+path('M67 68L84 59','#6be04e'),
 pair(eye)+path('M33 60H67Q78 67 67 76H33Q22 67 33 60ZM33 68H67M41 61V75M50 61V75M59 61V75'),
 pair(brow+eye)+path('M38 70H62'),
 pair(brow+eye)+path('M25 69H71M32 64V74M41 64V74M50 64V74M59 64V74M68 64V74M72 69L76 80'),
 pair(path('M10 10Q10 33 22 28L29 21Z','#cc7bff','#8c39dc')+path('M21 36L41 44M27 45Q28 54 35 49'))+smile,
 pair(path('M21 46Q30 33 39 46'))+path('M9 34L15 3L40 21Z','#ffc235','#f94c84')+path('M44 61Q56 61 49 68Q57 75 44 75')+path('M56 68L80 64Q88 63 84 56','#ffe649')+path('M72 25L76 19M22 62L18 56','#ff57ad')
 ][i]
 return '<svg class="pearl" viewBox="0 0 100 100" role="img" aria-label="'+pearlNames[i]+'" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="4.6">'+art+'</svg>'
}
const pearlPattern=new RegExp('('+pearls.join('|')+')','gu')
function pearlText(el,text){
 const parts=text.split(pearlPattern)
 if(parts.length===1){el.textContent=text;return}
 if(parts.length<=7&&parts.every((v,i)=>i%2||!v.trim()))el.classList.add('bigPearls')
 parts.forEach((v,i)=>{if(i%2)el.insertAdjacentHTML('beforeend',pearlFace(pearls.indexOf(v)));else el.append(document.createTextNode(v))})
}
function closePearls(){
 const p=$('#pearlGrid')
 if(!p||p.hidden)return false
 p.hidden=true;$('#emojiBtn').setAttribute('aria-expanded','false');return true
}
function pearlTools(i){
 const st=$('#stickers'),field=$('footer input'),dest=state[i].id
 st.insertAdjacentHTML('beforebegin','<div class="pearlRail"><button type="button" id="paperclip" aria-label="Прикрепить фото">'+icon('M20 11L11 20A5.6 5.6 0 0 1 3 12L13 2A4 4 0 0 1 19 8L9 18A2 2 0 0 1 6 15L15 6')+'</button><button type="button" id="emojiBtn" aria-label="Эмодзи" aria-expanded="false">'+icon('M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M8 9v1M16 9v1M8 15Q12 20 16 15')+'</button></div>')
 const grid=document.createElement('div')
 grid.id='pearlGrid';grid.hidden=true;st.closest('form').append(grid)
 grid.innerHTML=pearls.map((x,n)=>'<button type="button" aria-label="'+pearlNames[n]+'">'+pearlFace(n)+'</button>').join('')
 const em=$('#emojiBtn')
 em.onclick=()=>{
  if(closePearls())return
  closeFan();if(!$('#tray').hidden)st.click()
  field.blur();grid.hidden=false;em.setAttribute('aria-expanded','true')
 }
 Array.from(grid.children).forEach((b,n)=>b.onclick=()=>{
  if(field.maxLength>=0&&field.value.length-field.selectionEnd+field.selectionStart+pearls[n].length>field.maxLength)return
  field.setRangeText(pearls[n],field.selectionStart,field.selectionEnd,'end')
  field.dispatchEvent(new Event('input',{bubbles:true}))
  field.scrollLeft=field.scrollWidth
 })
 field.addEventListener('focus',closePearls);st.closest('form').addEventListener('submit',closePearls)
 const picker=document.createElement('input')
 picker.type='file';picker.accept='image/*';picker.hidden=true;picker.id='chatFile'
 st.closest('form').append(picker)
 $('#paperclip').onclick=()=>{if(!$('#tray').hidden)st.click();picker.click()}
 picker.onchange=()=>{const file=picker.files[0];picker.value='';if(file)previewPearl(file,dest,picker)}
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#emojiBtn,#pearlGrid,#send'))closePearls()},true)
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePearls()})


