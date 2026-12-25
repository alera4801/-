import {WebSocketServer} from 'ws'
import http from 'node:http'
import {randomBytes,randomUUID,createHash,timingSafeEqual,argon2} from 'node:crypto'
import {promisify} from 'node:util'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import QR from './qr/vendor/QRCode/index.js'
process.umask(0o077)
const pg=!!process.env.PGHOST, base=process.env.ORIGIN||'http://127.0.0.1:8787'
const url=new URL(base), secure=url.protocol==='https:'
if(url.origin!==base||(!secure&&url.hostname!=='127.0.0.1')||(pg&&!secure))throw Error('Invalid ORIGIN')
const cookie=secure?'__Host-volna':'volna',day=86400000
const hash=s=>createHash('sha256').update(s).digest('hex'), token=()=>randomBytes(32).toString('base64url')
const kdf=(password,salt)=>promisify(argon2)('argon2id',{message:Buffer.from(password),nonce:Buffer.from(salt,'hex'),parallelism:1,tagLength:32,memory:32768,passes:3})
let db
if(pg){const {Client}=await import('pg');db=new Client();await db.connect()}
else{mkdirSync('data',{recursive:true});const {DatabaseSync}=await import('node:sqlite');db=new DatabaseSync('data/volna.db',{timeout:5000})}
async function q(sql,...args){
 if(pg)return (await db.query(sql,args)).rows
 const st=db.prepare(sql)
 return args.length?st.all(Object.fromEntries(args.map((a,i)=>['$'+(i+1),a]))):st.all()
}
for(const sql of [
 "CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT UNIQUE NOT NULL CHECK(role='admin'), salt TEXT NOT NULL, digest TEXT NOT NULL, created BIGINT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS invites (code TEXT PRIMARY KEY, expires BIGINT NOT NULL, used BIGINT)",
 "CREATE TABLE IF NOT EXISTS sessions (keyhash TEXT PRIMARY KEY, account TEXT REFERENCES accounts(id) ON DELETE CASCADE, expires BIGINT NOT NULL)"
])await q(sql)
for(const sql of [
 "CREATE TABLE IF NOT EXISTS user_profiles (account TEXT PRIMARY KEY,display_name TEXT NOT NULL,username TEXT NOT NULL,tag TEXT UNIQUE,photo TEXT NOT NULL,avatar TEXT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY,name TEXT NOT NULL,handle TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,digest TEXT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS member_sessions (keyhash TEXT PRIMARY KEY,account TEXT REFERENCES members(id),expires BIGINT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS tickets (code TEXT PRIMARY KEY,expires BIGINT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY,name TEXT NOT NULL,category INTEGER NOT NULL,owner TEXT NOT NULL,created BIGINT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS posts (id TEXT PRIMARY KEY,author TEXT NOT NULL,dest TEXT NOT NULL,body TEXT NOT NULL,stamp INTEGER,created BIGINT NOT NULL,seen INTEGER DEFAULT 0,edited INTEGER DEFAULT 0,gone INTEGER DEFAULT 0)",
 "CREATE TABLE IF NOT EXISTS attachments (msg TEXT PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,author TEXT NOT NULL,nonce TEXT NOT NULL,kind TEXT NOT NULL,mime TEXT NOT NULL,duration INTEGER NOT NULL,cover BYTEA,payload BYTEA NOT NULL,size_bytes INTEGER NOT NULL,uploaded BIGINT NOT NULL,UNIQUE(author,nonce))",
 "CREATE TABLE IF NOT EXISTS hidden (msg TEXT REFERENCES posts(id) ON DELETE CASCADE,person TEXT,PRIMARY KEY(msg,person))",
 "CREATE TABLE IF NOT EXISTS delivered (msg TEXT REFERENCES posts(id) ON DELETE CASCADE,person TEXT,PRIMARY KEY(msg,person))",
 "CREATE TABLE IF NOT EXISTS viewed (msg TEXT REFERENCES posts(id) ON DELETE CASCADE,person TEXT,PRIMARY KEY(msg,person))",
 "CREATE INDEX IF NOT EXISTS by_dest ON posts(dest,created)",
 "CREATE INDEX IF NOT EXISTS by_author ON posts(author,created)"
])await q(sql)
let tail=Promise.resolve()
function serial(fn){const run=tail.then(fn);tail=run.catch(()=>{});return run}
async function transaction(fn){
 await q(pg?'BEGIN':'BEGIN IMMEDIATE')
 try{if(pg)await q('LOCK TABLE invites IN EXCLUSIVE MODE');const result=await fn();await q('COMMIT');return result}
 catch(e){await q('ROLLBACK');throw e}
}
const mode=process.argv[2]
if(mode==='invite'||mode==='status'){
 await transaction(async()=>{
  const [user]=await q('SELECT id,name,role,created FROM accounts')
  if(user){console.log('Администратор зарегистрирован:',user.name,user.id);return}
  if(mode==='status'){console.log('Администратор ещё не зарегистрирован.');return}
  const code=token(),link=base+'/#invite='+code
  await q('DELETE FROM invites')
  await q('INSERT INTO invites(code,expires) VALUES($1,$2)',hash(code),Date.now()+day)
  const qr=new QR(-1,0);qr.addData(link);qr.make()
  const size=qr.modules.length+8
  let path=''
  qr.modules.forEach((row,y)=>row.forEach((v,x)=>{if(v)path+='M'+(x+4)+' '+(y+4)+'h1v1h-1z'}))
  const out=pg?'/out':'data'
  writeFileSync(out+'/invite.html','<!doctype html><meta charset=utf-8><title>Волна</title><style>body{background:#0b2232;color:white;text-align:center;font:18px system-ui}svg{width:min(380px,88vw);display:block;margin:20px auto}a{color:#74eadc;overflow-wrap:anywhere}</style><h2>Волна · Первый администратор</h2><p>Одно приглашение на 24 часа. Никому не пересылай.</p><svg viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="'+path+'"/></svg><a rel="noreferrer" href="'+link+'">'+link+'</a>'+(pg?'':'<p>Локальный режим. Открой ссылку на этом компьютере.</p>'))
  console.log('Приглашение создано на 24 часа.')
 })
 if(pg)await db.end();else db.close()
}else{
const preview=process.argv.includes('--local-preview')
const interactions=preview?await import('./preview.mjs'):null
if(preview){
 if(pg||base!=='http://127.0.0.1:8787')throw Error('Local preview requires isolated SQLite')
 await interactions.seed(q,kdf)
}
const files=new Map(['/','/app.js','/style.css','/rooms.html','/rooms.js'].map(p=>[p,readFileSync('public/'+(p==='/'?'index.html':p.slice(1)))]))
const attempts=new Map()
function fail(status,msg){throw Object.assign(Error(msg),{status})}
 const lookup=async sid=> (await q("SELECT id,name,role FROM accounts a JOIN sessions s ON a.id=s.account WHERE s.keyhash=$1 AND s.expires>$2 UNION ALL SELECT id,name,'member' FROM members a JOIN member_sessions s ON a.id=s.account WHERE s.keyhash=$1 AND s.expires>$2",sid,Date.now()))[0]
async function snapshotFor(me,people,rooms){
 const uid=me.id
  const posts=await q('SELECT p.*,a.kind AS media,a.duration,CASE WHEN EXISTS(SELECT 1 FROM delivered WHERE msg=p.id AND person=p.dest) THEN 1 ELSE 0 END AS delivered,CASE WHEN EXISTS(SELECT 1 FROM viewed WHERE msg=p.id AND person=$1) THEN 1 ELSE 0 END AS viewedbyme FROM posts p LEFT JOIN attachments a ON a.msg=p.id WHERE (p.author=$1 OR dest=$1 OR dest IN (SELECT id FROM rooms)) AND NOT EXISTS(SELECT 1 FROM hidden WHERE msg=p.id AND person=$1) ORDER BY created,id',uid)
  if(preview)await interactions.decorate(q,posts,uid)
  const snapshot={me:{...me,...people.find(u=>u.id===uid),login:me.name},people,rooms,posts}
  const version=hash(JSON.stringify(snapshot))

 return {...snapshot,version}
}
async function snapshot(me){
 const people=await q("SELECT u.id,COALESCE(p.display_name,u.name) AS name,COALESCE(p.username,'') AS username,COALESCE(p.avatar,'') AS avatar FROM (SELECT id,name FROM accounts UNION ALL SELECT id,name FROM members) u LEFT JOIN user_profiles p ON u.id=p.account ORDER BY u.id")
 return snapshotFor(me,people,await q("SELECT * FROM rooms ORDER BY created,id"))
}
const uploads=new Set()
async function mediaEndpoint(req,res,send){
 if(req.method!=='POST'||req.headers.origin!==base||req.headers['content-type']!=='application/octet-stream')return send(403,{})
 const sid=hash((req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)||'')
 const me=await serial(()=>lookup(sid))
 if(!me)return send(401,{})
 const uid=me.id
 const [op,id,dest,kind,container,ms,coverSize]=(req.headers['x-volna-media']||'').split(':')
 const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
 if(!uuid.test(id||''))return send(400,{})
 if(op==='get'||op==='cover'){
  const col=op==='get'?'payload':'cover'
  const [file]=await serial(()=>q('SELECT a.mime,a.'+col+' AS bytes FROM attachments a JOIN posts p ON p.id=a.msg WHERE p.id=$1 AND p.gone=0 AND (p.author=$2 OR p.dest=$2 OR p.dest IN (SELECT id FROM rooms)) AND NOT EXISTS (SELECT 1 FROM hidden WHERE msg=p.id AND person=$2)',id,uid))
  if(!file?.bytes?.length)return send(404,{error:'Запись недоступна'})
  res.writeHead(200,{'Content-Type':op==='get'?file.mime:'image/jpeg','Content-Length':file.bytes.length})
  return res.end(file.bytes)
 }
 const file=kind==='file',movie=kind==='movie',photo=kind==='image',video=movie||kind==='video',duration=Number(ms),n=Number(coverSize)
 if(op!=='put'||!uuid.test(dest||'')||(file?container!=='bin'||duration!==1:photo?container!=='jpeg'||duration!==1:!['audio','video','movie'].includes(kind)||!['webm','mp4'].includes(container))||!Number.isInteger(duration)||duration<1||duration>(video&&!movie?60000:300000)||!Number.isInteger(n)||n<0||n>(video?65536:0))return send(400,{error:'Проверьте формат и длительность записи'})
 const max=video||file?12*1024*1024:4*1024*1024
 if(Number(req.headers['content-length'])>max)return send(413,{error:'Запись слишком большая'})
 if(uploads.has(uid)||uploads.size>=8)return send(429,{error:'Дождитесь завершения загрузки'})
 uploads.add(uid)
 try{
  let size=0;const chunks=[]
  for await(const part of req){size+=part.length;if(size>max)return send(413,{error:'Запись слишком большая'});chunks.push(part)}
  const data=Buffer.concat(chunks),cover=data.subarray(0,n)
  let payload=data.subarray(n),filename
  if(file){
   const length=data.length>=2?data.readUInt16BE(0):0
   if(!length||length>240||length+2>=data.length)return send(400,{error:'Проверьте файл'})
   try{filename=new TextDecoder('utf8',{fatal:true}).decode(data.subarray(2,2+length)).trim()}catch{}
   if(!filename||/[/\\\p{Cc}\p{Cf}]|^\.+$/u.test(filename))return send(400,{error:'Переименуйте файл'})
   payload=data.subarray(2+length)
  }
  if(!file&&(payload.length<100||(photo?payload.readUInt16BE(0)!==0xffd8||payload.readUInt16BE(payload.length-2)!==0xffd9:container==='webm'?payload.readUInt32BE(0)!==0x1a45dfa3:payload.toString('ascii',4,8)!=='ftyp')||(n&&(n<100||cover.readUInt16BE(0)!==0xffd8||cover.readUInt16BE(n-2)!==0xffd9))))return send(400,{error:'Неверный формат записи'})
  const msg=await serial(async()=>{
   if((await lookup(sid))?.id!==uid)fail(401,'Войдите снова')
   const [old]=await q('SELECT msg FROM attachments WHERE author=$1 AND nonce=$2',uid,id)
   if(old)return old.msg
   const [room]=await q('SELECT * FROM rooms WHERE id=$1',dest)
   if(room?(room.category===2&&room.owner!==uid):(dest===uid||!(await q('SELECT id FROM accounts WHERE id=$1 UNION ALL SELECT id FROM members WHERE id=$1',dest)).length))fail(403,'Нет доступа')
   const [used]=await q('SELECT COALESCE(SUM(size_bytes),0) AS total FROM attachments WHERE author=$1 AND uploaded>$2',uid,Date.now()-day)
   if(Number(used.total)+size>512*1024*1024)fail(429,'Суточный объём записей исчерпан')
   const key=randomUUID(),now=Date.now()
   await transaction(async()=>{
    await q('INSERT INTO posts(id,author,dest,body,created) VALUES($1,$2,$3,$4,$5)',key,uid,dest,file?filename:movie?'Видео':photo?'Фото':video?'Видеокружок':'Голосовое сообщение',now)
    await q('INSERT INTO attachments(msg,author,nonce,kind,mime,duration,cover,payload,size_bytes,uploaded) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',key,uid,id,kind,file?'application/octet-stream':(movie?'video':kind)+'/'+container,duration,n?cover:null,payload,size,now)
   })
   return key
  })
  changed();return send(200,{id:msg})
 }finally{uploads.delete(uid)}
}

const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ${secure?'wss':'ws'}://${url.host}; img-src 'self' data: blob:; media-src blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`)
 res.setHeader('X-Content-Type-Options','nosniff')
 const send=(status,obj)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))}
 try{
 if(req.headers.host!==url.host)return send(403,{})
 const p=req.url
 if(p==='/media')return await mediaEndpoint(req,res,send)
 if(req.method==='GET'&&files.has(p)){res.setHeader('Content-Type',({'/rooms.html':'text/html','/rooms.js':'text/javascript','/':'text/html','/style.css':'text/css','/app.js':'text/javascript'})[p]+'; charset=utf-8');return res.end(files.get(p))}
 if(req.method!=='POST'||req.headers.origin!==base||req.headers['content-type']!=='application/json')return send(403,{})
 let raw=''
 req.setEncoding('utf8')
 for await(const part of req){raw+=part;if(raw.length>12000)return send(413,{})}
 let b;try{b=JSON.parse(raw);if(!b||typeof b!=='object'||Array.isArray(b))return send(400,{})}catch{return send(400,{})}
 const sid=hash((req.headers.cookie||'').split('; ').find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)||'')
 const setCookie=(value,ttl)=>res.setHeader('Set-Cookie',cookie+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+ttl+(secure?'; Secure':''))
 const session=()=>lookup(sid)
 const clear=async()=>{for(const table of ['sessions','member_sessions'])await q('DELETE FROM '+table+' WHERE keyhash=$1 OR expires<=$2',sid,Date.now())}
 if(p==='/me'&&['photo','saveProfile'].includes(b.action)){
  const result=await serial(async()=>{
   const owner=await session()
   if(!owner)fail(401,'Войди заново')
   if(b.action==='photo'){
    if(typeof b.id!=='string'||b.id.length>64)fail(400,'Нет профиля')
    const [row]=await q('SELECT photo FROM user_profiles WHERE account=$1',b.id)
    return {photo:row?.photo||''}
   }
   const display=typeof b.name==='string'?b.name.trim().normalize('NFC'):''
   if(!display||display.length>32||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(display))fail(400,'Укажите имя до 32 символов')
   if(typeof b.username!=='string')fail(400,'Проверьте имя пользователя')
   const username=b.username.trim().replace(/^@/,'')
   if(username&&!/^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(username))fail(400,'Начните с латинской буквы. Допустимы 5–32 буквы, цифры и знак _')
   const tag=username.toLowerCase()||null
   if(tag&&(await q('SELECT account FROM user_profiles WHERE tag=$1 AND account<>$2',tag,owner.id)).length)fail(409,'Это имя пользователя уже занято')
   const [old]=await q('SELECT photo FROM user_profiles WHERE account=$1',owner.id)
   const photo=b.photo===undefined?(old?.photo||''):b.photo
   if(typeof photo!=='string'||photo.length>10800)fail(400,'Фото слишком большое')
   if(photo){
    if(!/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/.test(photo))fail(400,'Неверный формат фото')
    const bytes=Buffer.from(photo.split(',')[1],'base64')
    if(bytes.length<100||bytes.readUInt16BE(0)!==0xffd8||bytes.readUInt16BE(bytes.length-2)!==0xffd9)fail(400,'Не удалось прочитать фото')
    let ok=false
    for(let i=2;i+9<bytes.length&&bytes[i]===255;){
     const marker=bytes[i+1],len=bytes.readUInt16BE(i+2)
     if(len<2||i+2+len>bytes.length)break
     if(marker===192||marker===194){
      const size=bytes.readUInt16BE(i+5)
      ok=size>=32&&size<=192&&bytes.readUInt16BE(i+7)===size
      break
     }
     if(marker===218)break
     i+=2+len
    }
    if(!ok)fail(400,'Нужна квадратная миниатюра')
   }
   const avatar=photo?hash(photo):''
   await q('INSERT INTO user_profiles(account,display_name,username,tag,photo,avatar) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(account) DO UPDATE SET display_name=excluded.display_name,username=excluded.username,tag=excluded.tag,photo=excluded.photo,avatar=excluded.avatar',owner.id,display,username,tag,photo,avatar)
   return {id:owner.id,name:display,username,avatar}
  })
  if(b.action==='saveProfile')changed()
  return send(200,result)
 }

 if(p==='/me')return send(200,{user:await serial(session)||null})
 if(p==='/logout'){await serial(clear);drop(sid);setCookie('',0);return send(200,{})}
 if(['/sync','/ack','/invite','/post','/modify','/room'].includes(p)){
 const result=await serial(async()=>{
 const me=await session()
 if(!me)fail(401,'Войди заново')
 const uid=me.id
 if(p==='/ack'){
  if(!Array.isArray(b.ids)||b.ids.length<1||b.ids.length>100||b.ids.some(id=>typeof id!=='string'||id.length!==36))fail(400,'Некорректное подтверждение')
  const ids=[...new Set(b.ids)]
  const args=ids.map((_,i)=>'$'+(i+2)).join(',')
  const visible='id IN ('+args+') AND NOT EXISTS(SELECT 1 FROM hidden WHERE msg=posts.id AND person=$1)'
  let updates=await q('INSERT INTO delivered(msg,person) SELECT id,$1 FROM posts WHERE dest=$1 AND '+visible+' ON CONFLICT DO NOTHING RETURNING msg',uid,...ids)
  if(b.read===true){
   const read=await q('UPDATE posts SET seen=1 WHERE dest=$1 AND seen=0 AND '+visible+' RETURNING id',uid,...ids)
   const views=await q('INSERT INTO viewed(msg,person) SELECT id,$1 FROM posts WHERE dest IN (SELECT id FROM rooms) AND author<>$1 AND '+visible+' ON CONFLICT DO NOTHING RETURNING msg',uid,...ids)
   if(views.length)await q('UPDATE posts SET seen=1 WHERE seen=0 AND id IN (SELECT msg FROM viewed WHERE person=$1)',uid)
   updates=updates.concat(read,views)
  }
  if(updates.length)changed()
  return {ok:true}
 }
 if(p==='/invite'){
  if(me.role!=='admin')fail(403,'Только для администратора')
  const code=token(),link=base+'/#invite='+code
  await q('DELETE FROM tickets WHERE expires<=$1',Date.now())
  await q('INSERT INTO tickets VALUES($1,$2)',hash(code),Date.now()+day)
  const qr=new QR(-1,0);qr.addData(link);qr.make()
  return {link,qr:qr.modules}
 }
 if(p==='/room'){
  if(![1,2].includes(b.category)||typeof b.name!=='string'||!b.name.trim()||b.name.length>60)fail(400,'Проверь название')
  const id=randomUUID()
  await q('INSERT INTO rooms VALUES($1,$2,$3,$4,$5)',id,b.name.trim(),b.category,uid,Date.now())
  return {id}
 }
 const people=await q("SELECT u.id,COALESCE(p.display_name,u.name) AS name,COALESCE(p.username,'') AS username,COALESCE(p.avatar,'') AS avatar FROM (SELECT id,name FROM accounts UNION ALL SELECT id,name FROM members) u LEFT JOIN user_profiles p ON u.id=p.account ORDER BY u.id")
 const rooms=await q('SELECT * FROM rooms ORDER BY created,id')
 const room=rooms.find(r=>r.id===b.dest)
 const peer=people.some(u=>u.id===b.dest&&u.id!==uid)
 if(p==='/sync'){
  if(b.read&&peer)await q('UPDATE posts SET seen=1 WHERE dest=$1 AND author=$2 AND seen=0 AND NOT EXISTS(SELECT 1 FROM hidden WHERE msg=posts.id AND person=$1)',uid,b.dest)
  if(b.read&&room){
   await q('INSERT INTO viewed(msg,person) SELECT p.id,$1 FROM posts p WHERE p.dest=$2 AND p.author<>$1 AND NOT EXISTS(SELECT 1 FROM hidden WHERE msg=p.id AND person=$1) ON CONFLICT DO NOTHING',uid,b.dest)
   await q('UPDATE posts SET seen=1 WHERE dest=$1 AND seen=0 AND EXISTS(SELECT 1 FROM viewed WHERE msg=posts.id)',b.dest)
  }
  if(b.read)changed()
  const {version,...snapshot}=await snapshotFor(me,people,rooms)
  return b.version===version?{unchanged:true}:{...snapshot,version}
 }
 const body=typeof b.body==='string'?b.body.trim():''
 if(p==='/post'){
  if(!(peer||room)||room?.category===2&&room.owner!==uid)fail(403,'Нет доступа')
  if(!body||body.length>1600||b.stamp!=null&&(!Number.isInteger(b.stamp)||b.stamp<0||b.stamp>=12))fail(400,'Проверь сообщение')
  const id=randomUUID()
  const insert=()=>q('INSERT INTO posts(id,author,dest,body,stamp,created) VALUES($1,$2,$3,$4,$5,$6)',id,uid,b.dest,body,b.stamp??null,Date.now())
  if(preview&&b.replyTo!=null){
   if(typeof b.replyTo!=='string')fail(400,'Проверь ответ')
   const [parent]=await q('SELECT author,dest FROM posts WHERE id=$1 AND gone=0 AND NOT EXISTS(SELECT 1 FROM hidden WHERE msg=$1 AND person=$2)',b.replyTo,uid)
   if(!parent||!(room?parent.dest===b.dest:(parent.author===uid&&parent.dest===b.dest)||(parent.author===b.dest&&parent.dest===uid)))fail(404,'Исходное сообщение недоступно')
   await transaction(async()=>{await insert();await q('INSERT INTO replies VALUES($1,$2)',id,b.replyTo)})
  }else await insert()
  return {ok:true}
 }
 const [m]=await q('SELECT * FROM posts WHERE id=$1',b.id)
 if(!m||!(m.author===uid||m.dest===uid||rooms.some(r=>r.id===m.dest)))fail(404,'Сообщение недоступно')
 if(preview&&b.action==='react')await interactions.react(q,uid,m,b.emoji,fail)
 else if(b.action==='hide')await q('INSERT INTO hidden VALUES($1,$2) ON CONFLICT DO NOTHING',m.id,uid)
 else if(m.author!==uid||m.gone)fail(403,'Нет доступа')
 else if(b.action==='edit'&&(await q('SELECT msg FROM attachments WHERE msg=$1',m.id)).length)fail(400,'Запись нельзя редактировать')
 else if(b.action==='edit'&&body&&body.length<=1600&&m.stamp==null)await q('UPDATE posts SET body=$1,edited=seen WHERE id=$2',body,m.id)
 else if(b.action==='delete'){
  if(m.seen)await transaction(async()=>{
   await q('DELETE FROM attachments WHERE msg=$1',m.id)
   await q("UPDATE posts SET gone=1,edited=0,stamp=NULL,body='Сообщение удалено' WHERE id=$1",m.id)
  })
  else await q('DELETE FROM posts WHERE id=$1',m.id)
 }else fail(400,'Проверь сообщение')
 return {ok:true}
 })
 if(['/modify','/post','/room'].includes(p))changed()
 return send(200,result)
 }
 if(!['/register','/login'].includes(p))return send(404,{})
 const ip=pg?req.headers['x-real-ip']:req.socket.remoteAddress
 const now=Date.now();for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k)
 const rate=attempts.get(ip)||{until:now+60000,count:0};attempts.set(ip,rate)
 if(++rate.count>10||attempts.size>500)return send(429,{error:'Повтори через минуту.'})
 if(typeof b?.password!=='string'||b.password.length<10||b.password.length>128)fail(400,'Пароль должен содержать от 10 до 128 символов.')
 const key=token()
 await serial(async()=>{
 const name=typeof b.name==='string'?b.name.trim().normalize('NFC'):'',handle=name.toLowerCase()
 const [admin]=await q('SELECT * FROM accounts')
 if(admin){
 let id,table='member_sessions'
 if(p==='/register'){
  if(!name||name.length>32||/[\x00-\x1f]/.test(name))fail(400,'Укажи имя до 32 символов.')
  if(typeof b.code!=='string'||!/^[-\w]{43}$/.test(b.code))fail(409,'Неверное приглашение')
  const code=hash(b.code)
  if(!(await q('SELECT code FROM tickets WHERE code=$1 AND expires>$2',code,Date.now())).length)fail(409,'Приглашение недействительно или уже использовано.')
  if(handle===admin.name.normalize('NFC').toLowerCase()||(await q('SELECT id FROM members WHERE handle=$1',handle)).length)fail(409,'Имя занято. Выбери другое.')
  const salt=randomBytes(16).toString('hex'),digest=(await kdf(b.password,salt)).toString('hex')
  id=randomUUID()
  await transaction(async()=>{
   if(!(await q('DELETE FROM tickets WHERE code=$1 AND expires>$2 RETURNING code',code,Date.now())).length)fail(409,'Приглашение истекло')
   await q('INSERT INTO members VALUES($1,$2,$3,$4,$5)',id,name,handle,salt,digest)
   await clear()
   await q('INSERT INTO member_sessions VALUES($1,$2,$3)',hash(key),id,Date.now()+7*day)
  })
 }else{
  const owner=!name||handle===admin.name.normalize('NFC').toLowerCase()
  const user=owner?admin:(await q('SELECT * FROM members WHERE handle=$1',handle))[0]
  const proof=await kdf(b.password,user?.salt||'00'.repeat(16))
  if(!user||!timingSafeEqual(proof,Buffer.from(user.digest,'hex')))fail(401,'Проверь имя и пароль.')
  if(owner)table='sessions'
  await clear()
  await q('INSERT INTO '+table+' VALUES($1,$2,$3)',hash(key),user.id,Date.now()+7*day)
 }
 return
 }
 let id
 if(p==='/register'){
 const name=typeof b.name==='string'?b.name.trim():''
 if(!name||name.length>32||/[\x00-\x1f]/.test(name))fail(400,'Укажи имя до 32 символов.')
 const bad=()=>fail(409,'Приглашение недействительно, истекло или уже использовано.')
 if(typeof b.code!=='string'||!/^[\w-]{43}$/.test(b.code))bad()
 const code=hash(b.code)
 if(!(await q('SELECT code FROM invites WHERE code=$1 AND used IS NULL AND expires>$2',code,Date.now())).length)bad()
 const salt=randomBytes(16).toString('hex'), digest=(await kdf(b.password,salt)).toString('hex')
 id=randomUUID()
 await transaction(async()=>{
 const n=Date.now()
 if(!(await q('UPDATE invites SET used=$1 WHERE code=$2 AND used IS NULL AND expires>$1 RETURNING code',n,code)).length)bad()
 await q("INSERT INTO accounts VALUES($1,$2,'admin',$3,$4,$5)",id,name,salt,digest,n)
 await q('INSERT INTO sessions VALUES($1,$2,$3)',hash(key),id,n+7*day)
 })
 }else{
 const [user]=await q("SELECT * FROM accounts WHERE role='admin'")
 const proof=await kdf(b.password,user?.salt||'00'.repeat(16))
 if(!user||!timingSafeEqual(proof,Buffer.from(user.digest,'hex')))fail(401,'Не удалось войти. Проверь пароль.')
 await q('DELETE FROM sessions WHERE expires<=$1 OR keyhash=$2',Date.now(),sid)
 await q('INSERT INTO sessions VALUES($1,$2,$3)',hash(key),user.id,Date.now()+7*day)
 }
 })
 drop(sid);if(p==='/register')changed();setCookie(key,604800);send(200,{ok:true})
 }catch(e){send(e.status||500,{error:e.status?e.message:'Сервер временно недоступен.'})}
})
const sockets=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false})
const online=()=>[...new Set([...sockets.clients].filter(s=>s.readyState===1&&s.online&&s.uid).map(s=>s.uid))]
function emit(ws,data){
 if(ws.readyState!==1)return
 if(ws.bufferedAmount>2097152)return ws.terminate()
 ws.send(JSON.stringify(data))
}
function presence(){
 const people=online()
 for(const ws of sockets.clients)if(ws.uid&&!ws.watch)emit(ws,{type:'presence',people})
}
function drop(sid){
 for(const ws of sockets.clients)if(ws.sid===sid){ws.online=false;ws.close(4001,'expired')}
}
async function push(ws){
 if(ws.readyState!==1)return
 const me=await lookup(ws.sid)
 if(!me||ws.uid!==me.id)return drop(ws.sid)
 if(ws.watch){
  const unread=await q(`
   SELECT p.id,p.created,CASE WHEN p.dest=$1 THEN p.author ELSE p.dest END AS chat
   FROM posts p
   WHERE p.author<>$1 AND p.gone=0
    AND ((p.dest=$1 AND p.seen=0) OR
      (p.dest IN (SELECT id FROM rooms) AND NOT EXISTS
        (SELECT 1 FROM viewed v WHERE v.msg=p.id AND v.person=$1)))
    AND NOT EXISTS (SELECT 1 FROM hidden h WHERE h.msg=p.id AND h.person=$1)
   ORDER BY p.created DESC,p.id DESC LIMIT 100`,me.id)
  const version=hash(JSON.stringify(unread))
  if(ws.version!==version)emit(ws,{type:'inbox',account:me.id,unread})
  ws.version=version
  return
 }
 const x=await snapshot(me)
 if(ws.version===x.version)return
 const index=new Map(),posts=[]
 for(const m of x.posts){
  const key=hash(JSON.stringify(m))
  index.set(m.id,key)
  if(ws.index?.get(m.id)!==key)posts.push(m)
 }
 const removed=ws.index?[...ws.index.keys()].filter(k=>!index.has(k)):[]
 emit(ws,ws.index?{...x,type:'delta',posts,removed}:{...x,type:'full'})
 ws.index=index;ws.version=x.version
}
let queued=false
function changed(){
 if(queued)return
 queued=true
 setTimeout(()=>{queued=false;serial(async()=>{
  for(const s of sockets.clients)if(s.uid)await push(s).catch(()=>s.terminate())
 })},12)
}
server.on('upgrade',(req,socket,head)=>{
 socket.on('error',()=>socket.destroy())
 if(req.url!=='/live'||req.headers.host!==url.host||req.headers.origin!==base||sockets.clients.size>=100)return socket.destroy()
 const sid=hash((req.headers.cookie||'').split('; ').find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)||'')
 serial(async()=>{
  const me=await lookup(sid)
  if(!me||socket.destroyed)return socket.destroy()
  sockets.handleUpgrade(req,socket,head,ws=>{
   const watch=(req.headers.cookie||'').split(/;\s*/).includes('volna_watch=1')
   Object.assign(ws,{uid:me.id,sid,alive:true,watch,online:!watch})
   ws.on('error',()=>ws.terminate())
   ws.on('close',()=>{ws.online=false;presence()})
   ws.on('pong',()=>ws.alive=true)
   ws.on('message',buf=>{
    if(ws.watch)return
    let x;try{x=JSON.parse(buf.toString())}catch{return}
    if(x?.type==='focus'&&typeof x.show==='boolean'&&x.show!==ws.online){ws.online=x.show;presence()}
    if(x?.type!=='typing'||!ws.online||Date.now()-(ws.last||0)<700)return
    ws.last=Date.now()
    for(const peer of sockets.clients)if(peer.online&&peer.uid===x.to&&peer.uid!==ws.uid)emit(peer,{type:'typing',from:ws.uid})
   })
   presence()
   serial(()=>push(ws)).catch(()=>ws.terminate())
  })
 }).catch(()=>socket.destroy())
})
setInterval(()=>{
 for(const s of sockets.clients){
  if(!s.alive){s.terminate();continue}
  if(s.readyState!==1)continue
  s.alive=false;s.ping();emit(s,{type:'beat'})
  serial(()=>lookup(s.sid)).then(u=>{if(!u)drop(s.sid)}).catch(()=>s.terminate())
 }
},20000).unref()

server.listen(pg?3000:Number(url.port),pg||preview?'0.0.0.0':'127.0.0.1',()=>console.log('Волна',base))
}
