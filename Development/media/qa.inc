 const click=(p,s)=>p.ev("document.querySelector('"+s+"').click()")
 for(const p of [a,b]){await click(p,'.row');await p.until('active===0','chat')}
 await sleep(500)
 const openFan=async()=>{
  const point=await a.ev('(()=>{let r=document.querySelector("#send").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()')
  await a.cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
  await sleep(730)
  await a.cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await a.until('!document.querySelector(".modeFan").hidden','longpress')
 }
 const msgs=[]
 for(const k of ['voice','video']){
  const video=k==='video',sel=video?'.circleMsg':'.soundMsg'
  const before=await b.ev('document.querySelectorAll("'+sel+'").length')
  await openFan()
  if(!video)await snap(a,'fan')
  await click(a,'[data-mode='+k+']')
  if(!video)await snap(a,'ready')
  await click(a,'.recToggle')
  await sleep(650)
  log(await a.ev('document.querySelector(".clipRecorder")?.dataset.phase || document.querySelector("#notice").textContent'))
  await a.until('document.querySelector(".clipRecorder")?.dataset.phase==="recording"','record '+k)
  await sleep(700)
  await snap(a,k+'-record')
  await click(a,'.recToggle')
  assert(await a.ev('document.querySelector(".clipRecorder").dataset.phase==="paused"'))
  await sleep(300)
  await click(a,'.recToggle')
  await sleep(1600)
  await click(a,'.postClip')
  await sleep(600)
  log(await a.ev('document.querySelector(".clipNote")?.textContent'))
  await b.until('document.querySelectorAll("'+sel+'").length==='+ (before+1),'recipient '+k,10000)
  const id=await b.ev('Array.from(document.querySelectorAll("'+sel+'")).at(-1).dataset.key')
  msgs.push(id)
  const row='[data-key="'+id+'"]'
  await snap(b,k+'-idle')
  await click(b,row+' .clipPlay')
  const el='document.querySelector(\''+row+' '+(video?'video':'audio')+'\')'
  await b.until(el+'.currentTime>0.15','play '+k,6000)
  if(video)assert(await b.ev(el+'.videoWidth>0'))
  await snap(b,k+'-play')
  await click(b,row+' .clipPlay')
  assert(await b.ev(el+'.paused'))
  const from=await b.ev(el+'.currentTime')
  await click(b,row+' .clipPlay')
  await b.until(el+'.currentTime>'+from,'resume')
  await a.api('modify',{id,action:'edit',body:'bad'},400)
  log(k,'send, receive, play, pause, resume OK')
 }
 await b.cmd('Page.reload',{ignoreCache:true});await sleep(1200)
 await b.until('typeof ready!=="undefined"&&ready&&live','reload')
 if(await b.ev('active<0'))await click(b,'.row')
 await sleep(500)
 for(const id of msgs){
  const r='[data-key="'+id+'"]'
  await click(b,r+' .clipPlay')
  await b.until('document.querySelector(\''+r+'\').classList.contains("playing")','after reload')
  await a.api('modify',{id,action:'delete'})
  await b.until('!document.querySelector(\''+r+'\')','delete')
  assert.equal(await b.ev("mediaFetch('get:"+id+"').then(()=>false,()=>true)"),true)
 }
 for(const [kind,dur] of [['audio',300001],['video',60001]]){
 const q=await a.ev(`fetch('/media',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Volna-Media':['put',crypto.randomUUID(),state[0].id,'${kind}','webm',${dur},0].join(':')}}).then(r=>r.status)`)
 assert.equal(q,400)
 }
 for(const [mode,limit] of [['voice',300000],['video',60000]]){
  await openFan()
  await click(a,'[data-mode='+mode+']')
  await click(a,'.recToggle')
  await a.until('document.querySelector(".clipRecorder")?.dataset.phase==="recording"','start')
  await sleep(850)
  await a.ev('performance.now=()=>Performance.prototype.now.call(performance)+'+(limit-1500))
  await a.until('document.querySelector(".clipRecorder")?.dataset.phase==="review"','auto stop')
  assert.equal(await a.ev('document.querySelector(".recTime").textContent'),mode==='voice'?'5:00':'1:00')
  await a.ev('delete performance.now')
  await click(a,'.trashClip')
  log(mode,'auto stop OK')
 }
 log('reload, delete and limits OK')
}
try{await run()}catch(e){console.error(e.stack);process.exitCode=1}
finally{await call('Browser.close').catch(()=>{});proc.unref()}

