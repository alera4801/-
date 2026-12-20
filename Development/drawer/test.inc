 for(const [p,w,h] of [[a,390,844],[b,510,660],[a,320,568]]){
 await p.cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:true})
 await p.ev("document.querySelector('.logo').click()")
 await snap(p,'panel'+w)
 assert(await p.ev('sheet.open&&sheet.scrollWidth<=sheet.clientWidth+1'))
 await p.ev("document.querySelector('#editProfile').click()")
 assert(await p.ev('!!document.querySelector("#profileForm")'))
 await p.ev('window.volnaBack()')
 await p.ev("document.querySelector('.logo').click()")
 await p.ev('window.volnaBack()')
 assert(await p.ev('!sheet.open'))
 log(w,'OK')
 }
}
try{await run()}catch(e){console.error(e.stack);process.exitCode=1}
finally{await call('Browser.close').catch(()=>{});proc.unref()}
