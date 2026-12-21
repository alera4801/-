const {chromium}=require('playwright')
const assert=require('node:assert/strict')
async function test(){
  const mobile=process.env.MOBILE_ASSETS
  const args=mobile?['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']:[]
  const browser=await chromium.launch({args,channel:process.env.BROWSER_CHANNEL||'msedge',headless:!process.env.HEADED})
  try{
    const errors=[]
    let sockets=0
    async function open(name,peer){
      const page=await browser.newPage({viewport:name==='Маяк'?{width:390,height:844}:{width:320,height:640},hasTouch:true,isMobile:true})
      page.setDefaultTimeout(6000)
      if(mobile)await page.context().grantPermissions(['local-network-access'],{origin:'http://127.0.0.1:8787'})
      if(mobile)await page.route(/^http:\/\/127\.0\.0\.1:8787\/(rooms\.(js|html)|style\.css|emoji\.json)$/,r=>r.fulfill({path:require('node:path').join(mobile,new URL(r.request().url()).pathname.slice(1))}))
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
    const prefix='order-'+Date.now()+'-'
    if(mobile){
      for(const page of [a,b]){
        await page.waitForFunction(()=>live&&active>=0&&!motion)
        assert(await page.locator('footer button:visible').evaluateAll(bs=>bs.length===3&&bs.every(btn=>{
          const r=btn.getBoundingClientRect()
          return r.width>=48&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight
        })))
        await page.tap('#emojiBtn')
        const feed=page.locator('.emojiFeed'),rail=page.locator('.emojiCategories')
        const first=feed.locator('section[data-category="0"] button').first()
        await first.waitFor()
        assert(await page.evaluate(()=>{
          const probe=document.createElement('span')
          document.body.append(probe)
          try{
            return ['😀','😺','🙈','🤖','🐬','🔥','🫠','😈','💌'].every(v=>{
              const icon=emojiImage(v)
              probe.replaceChildren(icon)
              return (getComputedStyle(icon).backgroundImage!=='none')===(v==='😀')
            })
          }finally{probe.remove()}
        }))
        assert.equal(await feed.locator('h3').first().textContent(),'Недавние')
        assert.equal(await rail.locator('button').count(),10)
        assert.equal(await page.locator('#pearlGrid input,#pearlGrid select').count(),0)
        await feed.evaluate(el=>el.scrollTop=el.scrollHeight)
        await rail.locator('[aria-label="Флаги"][aria-pressed="true"]').waitFor()
        await feed.locator('section[data-category="9"] button').last().waitFor()
        assert(await feed.locator('button').count()<180)
        await rail.locator('[aria-label="Смайлики и эмоции"]').tap()
        await first.tap()
        const lastUsed=await page.inputValue('footer textarea')
        assert(lastUsed)
        await rail.locator('[aria-label="Недавние"]').tap()
        const latest=feed.locator('section[data-category="recent"] button').first()
        await latest.tap()
        assert.equal(await page.inputValue('footer textarea'),lastUsed+lastUsed)
        await page.tap('#emojiBtn')
        await page.tap('#emojiBtn')
        assert.equal(await feed.evaluate(el=>el.scrollTop),0)
        await latest.waitFor()
        assert(await page.inputValue('footer :is(input,textarea)'))
        for(const label of ['Стикеры','Эмодзи']){
          await page.getByText(label,{exact:true}).filter({visible:true}).last().tap()
          await page.locator(label==='Стикеры'?'#pearlGrid>button':'.emojiFeed button').first().waitFor()
          if(label==='Стикеры')assert(await page.locator('#pearlGrid>button img').evaluateAll(imgs=>imgs.length>0&&imgs.every(img=>Math.abs(img.offsetWidth-img.offsetHeight)<2&&img.offsetWidth>=84)))
        }
        await page.fill('footer :is(input,textarea)','')
        await page.tap('footer :is(input,textarea)')
      }
      const glass=a.locator('.msg .glassEmoji img[alt="🐬"]')
      const previous=await glass.count()
      await b.fill('footer textarea','😵‍💫🐬')
      assert.equal(await b.locator('.draftMirror .glassEmoji').count(),2)
      await b.locator('.draftMirror img').first().evaluate(img=>img.decode())
      assert(await b.locator('.draftMirror .glassEmoji,.draftMirror .pearl').evaluateAll(nodes=>nodes.every(el=>{
        const style=getComputedStyle(el)
        return style.backgroundColor==='rgba(0, 0, 0, 0)'&&style.filter==='none'&&style.boxShadow==='none'
      })))
      await b.getByRole('button',{name:'Отправить сообщение',exact:true}).click({delay:600})
      assert.equal(await b.locator('.modeFan:not([hidden])').count(),0)
      assert.equal(await b.locator('.draftMirror .glassEmoji').count(),0)
      await glass.nth(previous).waitFor()
      await glass.nth(previous).evaluate(img=>img.decode())
      assert.equal(await glass.nth(previous).locator('xpath=../..').locator('.pearl').count(),1)
      for(const [name,count] of [['Котёнок',9],['Сладкая парочка',18]]){
        await b.tap('#emojiBtn')
        await b.locator('.emojiTabs').getByText('Стикеры',{exact:true}).tap()
        await b.locator('.stickerPacks').getByText(name,{exact:true}).tap()
        const images=b.locator('#pearlGrid>button img')
        assert.equal(await images.count(),count)
        await images.evaluateAll(nodes=>Promise.all(nodes.map(img=>img.decode())))
        const alt=await images.last().getAttribute('alt')
        const received=a.locator('.msg.stamp img[alt="'+alt+'"]')
        const before=await received.count()
        await b.locator('#pearlGrid>button').last().tap()
        await received.nth(before).waitFor({state:'attached'})
      }
      await b.tap('#send')
      await b.waitForSelector('.modeFan:not([hidden]) button')
      await b.tap('#send')
      await b.waitForSelector('.modeFan[hidden]',{state:'attached'})
      const touch=await b.context().newCDPSession(b)
      const gesture=(type,x,y)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
      for(const mode of ['voice','video']){
        async function startRecording(){
          const rect=await b.locator('#send').boundingBox()
          await gesture('touchStart',rect.x+20,rect.y+20)
          const option=b.locator('.modeFan [data-mode="'+mode+'"]')
          await option.waitFor()
          await gesture('touchEnd')
          await option.tap()
          await b.tap('.recToggle')
          await b.waitForSelector('.clipRecorder[data-phase="recording"]')
        }
        await startRecording()
        await b.waitForTimeout(1150)
        await b.tap('.recToggle')
        await b.tap('.reviewClip')
        await b.waitForSelector('.clipRecorder[data-phase="review"]')
        await b.tap('.recToggle')
        await b.waitForFunction(()=>document.querySelector('.clipRecorder :is(audio,video)').currentTime>0)
        await b.tap('.trashClip')
        await b.waitForSelector('footer :is(input,textarea)')
        const clips=a.locator(mode==='video'?'.circleMsg':'.soundMsg')
        const count=await clips.count()
        await startRecording()
        await b.waitForTimeout(1250)
        await b.tap('.postClip')
        await clips.nth(count).waitFor({state:'attached'})
        const sent=b.locator(mode==='video'?'.circleMsg.mine':'.soundMsg.mine').last()
        const check=sent.locator(mode==='video'?'.clipDuration .checks svg':'time .checks svg')
        await check.waitFor()
        assert.equal(await sent.locator('.checks').count(),1)
        assert.equal(await sent.locator('time').count(),mode==='video'?0:1)
        await b.waitForSelector('#send')
      }
      await b.fill('footer textarea','one\ntwo\nthree')
      assert(await b.locator('footer textarea').evaluate(t=>t.offsetHeight>70))
      await b.fill('footer textarea','')
      let delay=true
      await a.route('**/post',async r=>{
        if(delay){delay=false;await new Promise(resolve=>setTimeout(resolve,450))}
        await r.continue()
      })
      await a.evaluate(prefix=>{
        for(let i=1;i<=3;i++){
          document.querySelector('footer textarea').value=prefix+i
          document.querySelector('footer').closest('form').requestSubmit()
        }
      },prefix)
      const batch=b.locator('.scroll>.msg').filter({hasText:prefix})
      await batch.nth(2).waitFor()
      assert.deepEqual((await batch.allTextContents()).map(s=>s.split(prefix)[1][0]),['1','2','3'])
      console.log('Mobile controls and ordered sends passed')
    }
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
      await from.locator('footer :is(input,textarea)').fill(value)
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
    await b.locator('.emojiActions button:has(img[alt="🔥"])').tap()
    await a.locator('.msg').filter({hasText:first}).locator('.reactCount img[alt="🔥"]').waitFor()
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
    await row.or(a.locator('footer :is(input,textarea)')).first().waitFor({state:'attached'})
    if(!await a.locator('footer :is(input,textarea)').isVisible()) await row.click()
    await a.locator('.msg').filter({hasText:last}).first().waitFor()
    if(mobile)assert.deepEqual((await a.locator('.scroll>.msg').filter({hasText:prefix}).allTextContents()).map(s=>s.split(prefix)[1][0]),['1','2','3'])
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
    if(mobile){
      await b.waitForFunction(id=>displayPosts.has(id),upload.id)
      const result=await b.evaluate(async id=>{
        const key='get:'+id
        await pendingMedia.get(key)
        if(mediaCache.has(key)){mediaBytes-=mediaCache.get(key).size;mediaCache.delete(key)}
        const original=mediaFetch
        let requests=0
        mediaFetch=(meta,...rest)=>{if(meta===key)requests++;return original(meta,...rest)}
        try{
          await Promise.all([mediaBlob(key),mediaBlob(key)])
          await mediaBlob(key)
        }finally{mediaFetch=original}
        const c=document.createElement('canvas')
        c.width=1920;c.height=1080
        const ctx=c.getContext('2d'),image=ctx.createImageData(c.width,c.height)
        for(let i=0;i<image.data.length;i+=4){
          const shade=(i/4%1920)/10+Math.random()*40
          image.data.set([shade,shade,shade,255],i)
        }
        ctx.putImageData(image,0,0)
        const originalData=lowData,sizes=[]
        try{
          for(const low of [false,true]){
            lowData=()=>low
            const photo=document.createElement('canvas')
            photo.width=low?1080:1600;photo.height=photo.width*9/16
            photo.getContext('2d').drawImage(c,0,0,photo.width,photo.height)
            sizes.push((await compressPhoto(photo)).size)
          }
        }finally{lowData=originalData}
        return {requests,sizes,bytes:mediaBytes}
      },upload.id)
      assert.equal(result.requests,1)
      assert(result.sizes[0]>result.sizes[1]&&result.bytes<=12*1024*1024)
      console.log('Media cache and synthetic JPEG',result)
    }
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
