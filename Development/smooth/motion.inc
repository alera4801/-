 const ease='cubic-bezier(.22,.65,.25,1)'
 const duration=360
 const fade=(el,dy,delay)=>{
  if(el)appearing.push(el.animate([{opacity:0,transform:'translateY('+dy+'px)'},{opacity:1,transform:'translateY(0)'}],{duration:270,delay,easing:ease,fill:'backwards'}))
 }
 appearing.push(under.animate([{opacity:1},{opacity:0}],{duration:300,easing:'ease-in-out',fill:'forwards'}))
 motion=rootView.animate([{opacity:0,transform:'translate3d(22px,0,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],{duration,easing:ease})
 fade(nav,-5,18)
 fade(box,9,42)
 fade(bottom,8,78)
 motion.onfinish=clearMotion

