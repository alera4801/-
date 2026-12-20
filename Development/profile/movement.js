const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let drag=null,motion=null,blockedTap=0,under=null,underScroll=0,returning=false
const travel='cubic-bezier(.2,0,0,1)'
function saveList(){
 under=rootView.cloneNode(true)
 under.inert=true
 under.setAttribute('aria-hidden','true')
 underScroll=box.scrollTop
 under.querySelectorAll('dialog,canvas').forEach(el=>el.remove())
 under.style.cssText='position:fixed;z-index:0;pointer-events:none;top:0;left:50%;margin:0;transform:translateX(-50%);width:'+rootView.clientWidth+'px;height:'+rootView.clientHeight+'px;overflow:hidden'
}
function revealList(){
 if(!under||under.isConnected)return
 document.body.append(under)
 under.querySelector('.scroll').scrollTop=underScroll
}
function clearMotion(){
 motion?.cancel();motion=null
 rootView.style.transform='';rootView.style.boxShadow=''
 under?.remove()
}
function startMotion(from,to,ms,done){
 motion?.cancel()
 if(reduced.matches||!rootView.animate){clearMotion();done?.();return}
 motion=rootView.animate([{transform:'translate3d('+from+'px,0,0)'},{transform:'translate3d('+to+'px,0,0)'}],{duration:ms,easing:travel,fill:'forwards'})
 motion.onfinish=()=>{clearMotion();done?.()}
}
function changeScreen(){
 resetSlide()
 if(active<0&&!$('#q'))offsets[tab]=box.scrollTop
 const opening=active<0&&/^#chat/.test(location.hash)
 clearMotion();returning=false;drag=null
 if(opening&&!reduced.matches)saveList()
 render();dock()
 if(active<0){under=null;return}
 if(!opening||reduced.matches)return
 revealList()
 rootView.style.boxShadow='-12px 0 34px #00131d59'
 startMotion(rootView.clientWidth,0,295)
}
function leaveChat(dx=0){
 if(returning)return
 returning=true
 revealList()
 startMotion(dx,rootView.clientWidth,Math.max(120,235*(1-dx/rootView.clientWidth)),()=>{
  if(/^#chat/.test(location.hash))history.back()
  else changeScreen()
 })
}
rootView.addEventListener('touchstart',e=>{
 if(e.touches.length!==1){cancelDrag();return}
 if(active<0||sheet.open||returning||e.target.closest('input,textarea,footer,dialog,#tray,button:not(.msg)'))return
 const t=e.touches[0]
 drag={x:t.clientX,y:t.clientY,at:performance.now(),dx:0,locked:false}
},{passive:true})
rootView.addEventListener('touchmove',e=>{
 if(!drag||e.touches.length!==1)return
 const dx=e.touches[0].clientX-drag.x,dy=Math.abs(e.touches[0].clientY-drag.y)
 if(!drag.locked){
  if(Math.max(Math.abs(dx),dy)<10)return
  if(dx<dy*1.35||sheet.open){drag=null;return}
  clearMotion();revealList();drag.locked=true
 }
 if(e.cancelable)e.preventDefault()
 drag.dx=Math.max(0,Math.min(dx,rootView.clientWidth))
 if(!reduced.matches)rootView.style.transform='translate3d('+drag.dx+'px,0,0)'
},{passive:false})
function cancelDrag(){
 const d=drag;drag=null
 if(d?.locked)startMotion(d.dx,0,160)
}
rootView.addEventListener('touchcancel',cancelDrag)
rootView.addEventListener('touchend',e=>{
 if(!drag?.locked){drag=null;return}
 if(e.cancelable)e.preventDefault()
 const d=drag;drag=null;blockedTap=performance.now()+350
 if(d.dx>rootView.clientWidth*.29||(d.dx>=54&&d.dx/(performance.now()-d.at)>.55))leaveChat(d.dx)
 else startMotion(d.dx,0,175)
},{passive:false})
rootView.addEventListener('click',e=>{if(performance.now()<blockedTap&&e.detail){e.preventDefault();e.stopImmediatePropagation()}},true)
function entrance(){
 if(!reduced.matches&&rootView.animate)rootView.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],{duration:300,easing:travel})
}
