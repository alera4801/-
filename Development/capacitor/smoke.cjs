const {chromium}=require('playwright')
const assert=require('node:assert/strict')
async function test(){
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:!process.env.HEADED})
  try{
    const errors=[]
    let sockets=0
    async function open(name,peer){
      const page=await browser.newPage({viewport:name==='Маяк'?{width:390,height:844}:{width:320,height:640},hasTouch:true,isMobile:true})
      page.setDefaultTimeout(6000)
      page.on('pageerror',e=>errors.push(e.name))
      page.on('websocket',ws=>ws.on('framereceived',()=>sockets++))
      await page.goto('http://127.0.0.1:8787/')
      await page.getByRole('button',{name}).click()
      await page.waitForURL('**/rooms.html')
      await page.locator('.row[data-chat]').filter({hasText:peer}).first().click()
      return page
    }
    const a=await open('Маяк','Коралл')
    const b=await open('Коралл','Маяк')
    if(process.env.PROFILE){
      await b.waitForFunction(()=>live&&active>=0&&!motion)
      const session=await b.context().newCDPSession(b)
      await session.send('Performance.enable')
      async function sample(label){
        const {metrics}=await session.send('Performance.getMetrics')
        const get=k=>metrics.find(m=>m.name===k).value
        console.log(label,{heapMiB:+(get('JSHeapUsedSize')/1048576).toFixed(2),nodes:get('Nodes'),listeners:get('JSEventListeners')})
      }
      await session.send('HeapProfiler.collectGarbage')
      await sample('baseline')
      for(const size of [500,2000,5000,0]){
        const elapsed=await b.evaluate(n=>{
          window.originalList??=state[active].m
          state[active].m=n?Array.from({length:n},(_,i)=>[String(i).padEnd(500,'x'),true,'10:00',null,false,false,false,1,'profile-'+i,'',true,false,null,null,[],null]):window.originalList
          const start=performance.now()
          messages()
          return Math.round(performance.now()-start)
        },size)
        if(size)assert.equal(await b.locator('.scroll > .msg').count(),size)
        await sample(size+' rows '+elapsed+'ms')
        await session.send('HeapProfiler.collectGarbage')
        await sample('after GC')
      }
    }
    async function send(from,to){
      const value='QA-'+Date.now()
      await from.locator('footer input').fill(value)
      await from.locator('#send').click()
      await to.locator('.msg').filter({hasText:value}).first().waitFor({timeout:4000})
      return value
    }
    const first=await send(a,b)
    const original=b.locator('.msg').filter({hasText:first}).first()
    await original.tap()
    assert(await b.locator('.emojiActions button').evaluateAll(buttons=>buttons.length===6&&buttons.every(btn=>{
      const rect=btn.getBoundingClientRect()
      return rect.left>=0&&rect.right<=innerWidth&&rect.width>=48&&rect.height>=48
    })))
    await b.locator('.emojiActions button').filter({hasText:'🔥'}).tap()
    await a.locator('.msg').filter({hasText:first}).locator('.reactCount').filter({hasText:'🔥'}).waitFor()
    await original.tap()
    await b.locator('#replyMessage').tap()
    await b.locator('#replyDraft').tap()
    await original.tap()
    await b.locator('#replyMessage').tap()
    await b.locator('#replyDraft').waitFor()
    const last=await send(b,a)
    await a.locator('.msg').filter({hasText:last}).locator('.quote').filter({hasText:first}).waitFor()
    assert(sockets>=2)
    await a.reload()
    const row=a.locator('.row[data-chat]').filter({hasText:'Коралл'}).first()
    await row.or(a.locator('footer input')).first().waitFor({state:'attached'})
    if(!await a.locator('footer input').isVisible()) await row.click()
    await a.locator('.msg').filter({hasText:last}).first().waitFor()
    await a.locator('.msg').filter({hasText:last}).locator('.quote').filter({hasText:first}).waitFor()
    await original.click()
    await b.locator('.emojiActions [aria-pressed=true]').click()
    await original.locator('.reactCount').waitFor({state:'detached'})
    assert.deepEqual(errors,[])
    const upload=await a.evaluate(async()=>{
      const {people}=await (await fetch('/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).json()
      const dest=people.find(p=>p.name==='Коралл').id
      const canvas=document.createElement('canvas')
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg'))
      const response=await fetch('/media',{method:'POST',headers:{
        'Content-Type':'application/octet-stream',
        'X-Volna-Media':['put',crypto.randomUUID(),dest,'image','jpeg',1,0].join(':')
      },body:blob})
      if(!response.ok) throw Error('Upload failed')
      return {id:(await response.json()).id,size:blob.size}
    })
    const download=await b.evaluate(async id=>{
      const r=await fetch('/media',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Volna-Media':'get:'+id}})
      return [r.status,r.headers.get('content-type'),(await r.blob()).size]
    },upload.id)
    assert.deepEqual(download,[200,'image/jpeg',upload.size])
    const stats=await b.evaluate(()=>{
      const saved=state[active].m
      const list=state[active].m=[]
      try{
        for(let i=0;i<500;i++)list.push(['QA '+i,true,'10:00',null,false,false,false,1,'qa-'+i,'',true,false,null,null,[],null])
        messages()
        box.scrollTop=500
        const offset=box.scrollTop
        const before=[...box.children]
        list[499]=list[499].slice()
        list[499][14]=[{emoji:'👍',total:1,mine:1}]
        const start=performance.now()
        messages(true)
        return {kept:before.filter(n=>n.isConnected).length,scroll:box.scrollTop===offset,ms:Math.round(performance.now()-start)}
      }finally{state[active].m=saved;messages()}
    })
    assert.equal(stats.kept,499)
    assert(stats.scroll)
    console.log('Chat, reactions, replies, reload and JPEG passed. 500 rows:',stats)
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e.name,e.stack.split('\n').filter(l=>l.includes('smoke.cjs')));process.exitCode=1})
