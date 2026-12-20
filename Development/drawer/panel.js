function placeDrawer(){
 const tabs=bar.querySelector('.tabs')
 if(!tabs)return
 const r=$('main').getBoundingClientRect(),t=tabs.getBoundingClientRect()
 const style=$('main').style
 style.setProperty('--drawerLeft',r.left+'px')
 style.setProperty('--drawerTop',t.top+'px')
 style.setProperty('--drawerWidth',Math.round(Math.min(r.width-58,Math.max(240,r.width*.52)))+'px')
 style.setProperty('--tabCenter',tabs.children[0].getBoundingClientRect().left-r.left+tabs.children[0].offsetWidth/2+'px')
}
function mountDrawer(){
 placeDrawer()
 sheet.classList.add('profileDrawer')
 const tech=document.createElement('div')
 tech.className='drawerTech'
 const total=$('#registeredTotal')
 if(total)tech.append(total.parentElement)
 tech.append($('#networkInfo'))
 tech.insertAdjacentHTML('beforeend','<div>Волна · 0.13</div><small>Приложение создано с помощью ИИ</small>')
 sheet.append(tech)
 const paths={editProfile:'M4 20l5-1L20 8l-4-4L5 15zM13 7l4 4',invite:'M16 20v-1a6 6 0 0 0-12 0v1M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M19 8v6M16 11h6',tone:'M6 10a6 6 0 0 1 12 0c0 4 2 6 2 7H4c0-1 2-3 2-7M10 20q2 2 4 0',out:'M11 4H4v16h7M10 12h11m-5-5 5 5-5 5'}
 queueMicrotask(()=>{
 if(!sheet.open||!sheet.classList.contains('profileDrawer'))return
 for(const [id,d] of Object.entries(paths)){
 const btn=sheet.querySelector('#'+id)
 if(btn)btn.innerHTML=icon(d)+'<span>'+btn.textContent+'</span>'
 }
 sheet.scrollTop=0;sheet.setAttribute('tabindex','-1');sheet.focus({preventScroll:true})
 })
 sheet.onclick=e=>{if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close()}}
}
window.addEventListener('resize',()=>{if(sheet.open&&sheet.classList.contains('profileDrawer'))placeDrawer()})




