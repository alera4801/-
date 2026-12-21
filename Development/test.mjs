import {spawn,execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {readFileSync,mkdtempSync,rmSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
const cwd=mkdtempSync(tmpdir()+'/volna-'),base='http://127.0.0.1:18787',opt={cwd,env:{ORIGIN:base}},file=resolve('server.mjs')
symlinkSync(resolve('public'),cwd+'/public','junction')
let server
async function start(){server=spawn(process.execPath,[file],opt);await once(server.stdout,'data')}
async function stop(){server.kill();await once(server,'exit')}
function issue(){execFileSync(process.execPath,[file,'invite'],opt);return readFileSync(cwd+'/data/invite.html','utf8').match(/#invite=([\w-]{43})/)[1]}
const password=randomBytes(5).toString('hex')
const post=(p,b={},cookie='')=>fetch(base+'/'+p,{method:'POST',headers:{origin:base,'content-type':'application/json',cookie},body:JSON.stringify(b)})
try{
const old=issue(),code=issue();await start()
assert.equal((await fetch(base)).status,200)
assert.equal((await post('register',{code,password:password.slice(1),name:'Тест'})).status,400)
const reg=code=>post('register',{code,password,name:'Тест'})
assert.equal((await reg(old)).status,409)
let results=await Promise.all([reg(code),reg(code)])
assert.deepEqual(results.map(r=>r.status).sort(),[200,409])
assert.equal((await reg(code)).status,409)
let cookie=results.find(r=>r.ok).headers.get('set-cookie').split(';')[0]
await stop();await start()
const me=async()=> (await (await post('me',{},cookie)).json()).user
assert.equal((await me()).role,'admin')
await post('logout',{},cookie);assert.equal(await me(),null)
assert.equal((await post('login',{password:password+'a'})).status,401)
assert.equal((await post('login',{password})).status,200)
let db=new DatabaseSync(cwd+'/data/volna.db')
assert.equal(db.prepare('select count(*) as n from accounts').get().n,1)
assert.notEqual(db.prepare('select digest from accounts').get().digest,password);db.close()
console.log('PASS: invite rotation, simultaneous redemption, replay, restart, session, logout, login, admin count')
}finally{if(server?.exitCode===null)server.kill();rmSync(cwd,{recursive:true,force:true})}
