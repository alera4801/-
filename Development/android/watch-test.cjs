const ws=require('ws'),http=require('http'),assert=require('assert/strict')
const creds=JSON.parse(require('fs').readFileSync(0,'utf8'))
const base=process.env.ORIGIN, host=new URL(base).host
assert.equal(base,'https://127.0.0.1:9443')
const accounts=[{},{}]
function api(i,path,body={}){
 return new Promise((ok,no)=>{
 const req=http.request({hostname:'127.0.0.1',port:3000,path:'/'+path,method:'POST',headers:{host,origin:base,'content-type':'application/json',cookie:accounts[i].cookie||''}},r=>{
 let s='';r.on('data',d=>s+=d);r.on('end',()=>{
 if(r.statusCode!==200)return no(Error(path+' '+r.statusCode))
 if(r.headers['set-cookie'])accounts[i].cookie=r.headers['set-cookie'][0].split(';')[0]
 ok(JSON.parse(s))
 })
 });req.on('error',no);req.end(JSON.stringify(body))
 })
}
let latest,events=0
async function wait(f){for(let i=0;i<80;i++){if(f())return;await new Promise(r=>setTimeout(r,45))}throw Error('timeout '+f)}
async function run(){
 for(const i of [0,1]){await api(i,'login',creds[i]);accounts[i].id=(await api(i,'me')).user.id}
 const [a,b]=accounts
 const watcher=new ws('ws://127.0.0.1:3000/live',{headers:{host,origin:base,cookie:b.cookie+'; volna_watch=1'}})
 watcher.on('message',data=>{
 const x=JSON.parse(data)
 if(x.type==='beat')return
 assert.equal(x.type,'inbox');assert(x.account===b.id)
 for(const m of x.unread)assert.deepEqual(Object.keys(m).sort(),['chat','created','id'])
 latest=x.unread;events++
 })
 await wait(()=>latest)
 const viewer=new ws('ws://127.0.0.1:3000/live',{headers:{host,origin:base,cookie:a.cookie}})
 let presence
 viewer.on('message',data=>{const x=JSON.parse(data);if(x.type==='presence')presence=x.people})
 await wait(()=>presence)
 assert(!presence.includes(b.id))
 const tag='push-'+Date.now()
 await api(1,'post',{dest:a.id,body:tag+'out'})
 await new Promise(r=>setTimeout(r,150));assert.equal(events,1)
 for(const cat of [0,1,2]){
 const dest=cat?(await api(0,'room',{name:tag+cat,category:cat})).id:b.id
 const n=events
 await api(0,'post',{dest,body:tag+cat})
 await wait(()=>events>n)
 const m=latest[0];assert(m.chat===(cat?dest:a.id))
 await api(0,'modify',{id:m.id,action:'edit',body:tag+'edit'})
 await new Promise(r=>setTimeout(r,140));assert.equal(events,n+1)
 await api(1,'ack',{ids:[m.id],read:true})
 await wait(()=>!latest.some(y=>y.id===m.id))
 console.log('incoming, edit, read OK',cat)
 }
 await api(1,'logout');await wait(()=>watcher.readyState===3)
 viewer.close();await api(0,'logout');console.log('no content, no self, offline presence, logout OK')
}
run().catch(e=>{console.error(e.message);process.exit(1)})
