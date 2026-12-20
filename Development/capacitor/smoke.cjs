const {chromium}=require('playwright')
const assert=require('node:assert/strict')
async function test(){
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
  try{
    const errors=[]
    let sockets=0
    async function open(name,peer){
      const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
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
    async function send(from,to){
      const value='QA-'+Date.now()
      await from.locator('footer input').fill(value)
      await from.locator('#send').click()
      await to.locator('.msg').filter({hasText:value}).first().waitFor({timeout:4000})
      return value
    }
    await send(a,b)
    const last=await send(b,a)
    assert(sockets>=2)
    await a.reload()
    const row=a.locator('.row[data-chat]').filter({hasText:'Коралл'}).first()
    await row.or(a.locator('footer input')).first().waitFor({state:'attached'})
    if(!await a.locator('footer input').isVisible()) await row.click()
    await a.locator('.msg').filter({hasText:last}).first().waitFor()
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
    console.log('Two profiles, live exchange, reload and JPEG passed')
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e.name,e.stack.split('\n').filter(l=>l.includes('smoke.cjs')));process.exitCode=1})
