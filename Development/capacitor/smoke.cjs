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
      if(process.env.TEST_DOUBLE&&name==='Коралл'){
        const shared=new Map()
        await page.exposeFunction('quickStorage',({id,data})=>{
          if(data){shared.set(id,data);return null}
          return shared.get(id)||''
        })
        await page.addInitScript(()=>{
          window.VolnaQuick={async postMessage(msg){
            const data=await window.quickStorage(JSON.parse(msg))
            if(data!==null)this.onmessage({data})
          }}
        })
      }
      if(mobile)await page.context().grantPermissions(['local-network-access'],{origin:'http://127.0.0.1:8787'})
      if(mobile)await page.route(/^http:\/\/127\.0\.0\.1:8787\/(rooms\.(js|html)|style\.css|emoji\.json)$/,r=>r.fulfill({path:require('node:path').join(mobile,new URL(r.request().url()).pathname.slice(1))}))
      page.on('pageerror',e=>errors.push(e.name))
      page.on('websocket',ws=>ws.on('framereceived',()=>sockets++))
      await page.goto('http://127.0.0.1:8787/')
      await page.getByRole('button',{name}).click()
      await page.waitForURL('**/rooms.html')
      const peerRow=page.locator('.row[data-chat]').filter({hasText:peer}).first()
      if(mobile){
        await peerRow.waitFor()
        await page.waitForFunction(()=>!document.querySelector('#tide'))
        assert.deepEqual(await page.evaluate(()=>{
          const sample=bar.cloneNode(true),size=state.length
          const counts=state.map(chat=>chat.n)
          try{
            for(const chat of state)chat.n=0
            for(const [category,n] of [[0,3],[0,12],[1,8],[1,4],[2,8]])state.push({category,n})
            const read=()=>{
              updateUnreadTabs(sample)
              return [...sample.querySelectorAll('.tabs button')].map(b=>b.querySelector('.tabUnread')?.textContent||'')
            }
            const initial=read()
            state[size].n=0
            state[size+1].n=0
            state[size+4].n=123
            return [initial,read()]
          }finally{
            state.length=size
            state.forEach((chat,i)=>chat.n=counts[i])
          }
        }),[['15','12','8'],['','12','99+']])
        const before=await peerRow.boundingBox()
        await page.evaluate(()=>menu())
        await page.locator('#sheet.profileDrawer').waitFor()
        const version=require('node:fs').readFileSync('android/app/build.gradle','utf8').match(/versionName\s+"([^"]+)"/)[1]
        assert((await page.locator('.drawerTech').innerText()).includes('Версия '+version))
        assert.equal(await page.locator('.credits[open],.artCredit').count(),0)
        await page.evaluate(()=>Promise.all(sheet.getAnimations().map(a=>a.finished.catch(()=>{}))))
        assert.deepEqual(await peerRow.boundingBox(),before)
        if(name==='Коралл'){
          await page.locator('#quickSettings').click()
          await page.locator('.quickSlots button').nth(3).click()
          await page.locator('.quickEditor [aria-label="Животные и природа"]').click()
          await page.locator('.quickEditor img[alt="🐵"]').locator('..').locator('..').click()

          await page.locator('#quickSave').click()
          assert.deepEqual(await page.evaluate(()=>quickReactions()),['❤️','👍','😂','🐵','🔥'])
        }
        await page.evaluate(()=>sheet.close())
      }
      await peerRow.click()
      return page
    }
    const a=await open('Маяк','Коралл')
    const b=await open('Коралл','Маяк')
    if(mobile&&process.env.TEST_GIF){
      await b.waitForFunction(()=>active>=0&&!motion)
      const count=await a.locator('.gifMessage').count()
      await b.tap('#emojiBtn')
      await b.locator('.emojiTabs').getByText('GIF',{exact:true}).tap()
      await b.locator('.gifTiles img').first().waitFor()
      await b.locator('.gifGroups').getByText('Объятия',{exact:true}).tap()
      await b.fill('.gifSearch input','смех')
      await b.locator('.gifTiles .loaded img[alt="Смех"]').first().waitFor({timeout:20000})
      await b.locator('.gifTiles .loaded img[alt="Смех"]').first().tap()
      const msg=a.locator('.gifMessage').nth(count)
      await msg.scrollIntoViewIfNeeded()
      await msg.locator('img').waitFor()
      assert(await msg.locator('img').evaluate(i=>i.naturalWidth>0))
      const event=a.waitForEvent('download')
      await msg.locator('.saveGif').click()
      const file=await (await event).path()
      const fs=require('node:fs')
      assert.equal(fs.readFileSync(file).subarray(0,3).toString(),'GIF')
      await b.tap('#emojiBtn')
      await b.locator('.gifGroups').getByText('Недавние',{exact:true}).tap()
      assert.equal(await b.locator('.gifTiles img').first().getAttribute('alt'),'Смех')
      assert.deepEqual(errors,[])
      console.log('GIF library, search, categories, send, file download and recents passed')
      return
    }
    if(mobile&&process.env.TEST_ROUTES){
      await a.waitForFunction(()=>live)
      await a.evaluate(()=>{
        window.routeSignals=[]
        window.VolnaRoute={postMessage:m=>routeSignals.push(m)}
        socket.close()
      })
      await a.waitForFunction(()=>routeSignals.length===1)
      await a.waitForFunction(()=>live)
      assert.deepEqual(await a.evaluate(async()=>{
        const original=window.fetch
        try{
          for(const code of [401,403,429,502,0]){
            window.fetch=async()=>{if(!code)throw TypeError('connection closed');return new Response(null,{status:code})}
            await routeFetch('/sync',{}).catch(()=>{})
          }
          reset()
          return routeSignals
        }finally{window.fetch=original}
      }),['lost','lost','lost'])
      console.log('Socket close, reconnect, network failure and HTTP status checks passed')
      return
    }
    if(mobile&&process.env.TEST_DOUBLE){
      await b.reload()
      await b.waitForFunction(()=>active>=0&&live&&!motion)
      assert.equal(await b.evaluate(()=>quickPrefs.emoji),'🐵')
      await b.evaluate(()=>editQuickReactions())
      await b.locator('.quickSlots button').last().click()
      await b.locator('#quickSave').click()
      await b.evaluate(()=>{
        sheet.close()
        // Simulate entering from a route without a local preference.
        localStorage.removeItem(quickKey()+'.prefs')
      })
      await b.reload()
      await b.waitForFunction(()=>active>=0&&live&&!motion)
      assert.equal(await b.evaluate(()=>quickPrefs.emoji),'🔥')
      for(const [sender,receiver,emoji] of [[a,b,'🔥'],[b,a,'👍']]){
        const text=await send(sender,receiver)
        const target=receiver.locator('.msg').filter({hasText:text}).first()
        await receiver.waitForTimeout(500)
        await target.scrollIntoViewIfNeeded()
        await receiver.waitForTimeout(450)
        const r=await target.boundingBox()
        for(let n=0;n<2;n++)await receiver.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)
        await sender.locator('.msg').filter({hasText:text}).locator('.reactCount img[alt="'+emoji+'"]').waitFor()
        assert(!await receiver.locator('#sheet').isVisible())
        await target.tap()
        await receiver.locator('#sheet .emojiActions').waitFor()
        await receiver.evaluate(()=>sheet.close())
      }
      assert.deepEqual(errors,[])
      console.log('Double taps, custom and default reactions, single tap passed')
      return
    }
    if(mobile&&process.env.TEST_ATTACHMENTS==='1')return await require(process.cwd()+'/attachment-test.cjs')(a,b,errors)
    if(mobile){
      await a.waitForFunction(()=>active>=0&&!motion)
      const input=a.locator('footer textarea')
      const draft='Первая строка\nВторая 🌊'
      await input.fill(draft)
      const held=await a.evaluate(async()=>{
        const back=history.back
        try{
          // Hold history navigation for two paints after the swipe has finished.
          await new Promise(resolve=>{
            history.back=resolve
            leaveChat(rootView.clientWidth*.6)
          })
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
          return under?.isConnected&&under.querySelector('.row')!=null&&getComputedStyle(rootView).visibility==='hidden'
        }finally{history.back=back;back.call(history)}
      })
      assert(held,'The list must cover the old chat until navigation commits')
      await a.waitForFunction(()=>active<0&&!motion&&getComputedStyle(rootView).visibility==='visible')
      const peer=a.locator('.row[data-chat]').filter({hasText:'Коралл'}).first()
      await peer.locator('.hasDraft').waitFor()
      assert.equal(await a.locator('.row .hasDraft').count(),1)
      await a.reload()
      await peer.locator('.hasDraft').waitFor()
      await peer.click()
      await input.waitFor()
      assert.equal(await input.inputValue(),draft)
      await a.locator('.draftMirror .glassEmoji').first().waitFor({state:'attached'})
      await input.fill('')
      assert.equal(await a.evaluate(()=>readDraft(state[active].id)),'')
      assert.equal(await b.locator('footer textarea').inputValue(),'')
      console.log('Draft preview, reload, emoji and removal passed')
    }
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
      const bubbles=await a.evaluate(prefix=>{
        const button=document.querySelector('#send'),field=document.querySelector('footer textarea')
        const icon=button.querySelector('svg')
        field.value=prefix+1
        field.dispatchEvent(new Event('input',{bubbles:true}))
        const visible=icon===button.querySelector('svg')&&icon.getBoundingClientRect().width===30
        button.click()
        return [visible,icon.querySelectorAll('circle').length,button.querySelectorAll('.spark').length]
      },prefix)
      assert.deepEqual(bubbles,[true,3,3])
      await a.evaluate(prefix=>{
        for(let i=2;i<=3;i++){
          document.querySelector('footer textarea').value=prefix+i
          document.querySelector('footer').closest('form').requestSubmit()
        }
      },prefix)
      const batch=b.locator('.scroll>.msg').filter({hasText:prefix})
      await batch.nth(2).waitFor()
      assert.equal(await a.evaluate(()=>readDraft(state[active].id)),'')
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
    assert(await b.locator('.emojiActions button').evaluateAll((buttons,count)=>buttons.length===count&&buttons.every(btn=>{
      const rect=btn.getBoundingClientRect()
      return rect.left>=0&&rect.right<=innerWidth&&rect.width>=48&&rect.height>=48
    }),mobile?5:6))
    const reaction=mobile?'🐵':'🔥'
    await b.locator('.emojiActions button:has(img[alt="'+reaction+'"])').tap()
    await a.locator('.msg').filter({hasText:first}).locator('.reactCount img[alt="'+reaction+'"]').waitFor()
    await original.tap()
    await b.locator('#replyMessage').tap()
    await b.locator('#replyDraft').tap()
    if(mobile){
      const swipe=await b.context().newCDPSession(b)
      async function swipeMessage(distance){
        const r=await original.boundingBox()
        const x=r.x+r.width-10,y=r.y+r.height/2
        for(const dx of [0,12,distance]){
          await swipe.send('Input.dispatchTouchEvent',{type:dx?'touchMove':'touchStart',touchPoints:[{x:x-dx,y}]})
        }
        await swipe.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      }
      await swipeMessage(26)
      assert.equal(await b.locator('#replyDraft,.swipeReply').count(),0)
      await original.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{}))))
      await swipeMessage(72)
      assert.equal(await b.locator('.swipeReply').count(),0)
    }else{
      await original.tap()
      await b.locator('#replyMessage').tap()
    }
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
