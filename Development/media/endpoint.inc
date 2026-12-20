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
 const video=kind==='video',duration=Number(ms),n=Number(coverSize)
 if(op!=='put'||!uuid.test(dest||'')||!['audio','video'].includes(kind)||!['webm','mp4'].includes(container)||!Number.isInteger(duration)||duration<1||duration>(video?60000:300000)||!Number.isInteger(n)||n<0||n>(video?65536:0))return send(400,{error:'Проверьте формат и длительность записи'})
 const max=video?12*1024*1024:4*1024*1024
 if(Number(req.headers['content-length'])>max)return send(413,{error:'Запись слишком большая'})
 if(uploads.has(uid)||uploads.size>=8)return send(429,{error:'Дождитесь завершения загрузки'})
 uploads.add(uid)
 try{
  let size=0;const chunks=[]
  for await(const part of req){size+=part.length;if(size>max)return send(413,{error:'Запись слишком большая'});chunks.push(part)}
  const data=Buffer.concat(chunks),cover=data.subarray(0,n),payload=data.subarray(n)
  if(payload.length<100||(container==='webm'?payload.readUInt32BE(0)!==0x1a45dfa3:payload.toString('ascii',4,8)!=='ftyp')||(n&&(n<100||cover.readUInt16BE(0)!==0xffd8||cover.readUInt16BE(n-2)!==0xffd9)))return send(400,{error:'Неверный формат записи'})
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
    await q('INSERT INTO posts(id,author,dest,body,created) VALUES($1,$2,$3,$4,$5)',key,uid,dest,video?'Видеокружок':'Голосовое сообщение',now)
    await q('INSERT INTO attachments(msg,author,nonce,kind,mime,duration,cover,payload,size_bytes,uploaded) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',key,uid,id,kind,kind+'/'+container,duration,n?cover:null,payload,size,now)
   })
   return key
  })
  changed();return send(200,{id:msg})
 }finally{uploads.delete(uid)}
}
