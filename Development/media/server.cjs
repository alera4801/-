const fs=require('fs')
let s=fs.readFileSync('original.mjs','utf8')
function sub(a,b){if(!s.includes(a))throw Error(a);s=s.replace(a,()=>b)}
sub(' "CREATE TABLE IF NOT EXISTS hidden',` "CREATE TABLE IF NOT EXISTS attachments (msg TEXT PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,author TEXT NOT NULL,nonce TEXT NOT NULL,kind TEXT NOT NULL,mime TEXT NOT NULL,duration INTEGER NOT NULL,cover BYTEA,payload BYTEA NOT NULL,size_bytes INTEGER NOT NULL,uploaded BIGINT NOT NULL,UNIQUE(author,nonce))",
 "CREATE TABLE IF NOT EXISTS hidden`)
sub('SELECT p.*,CASE','SELECT p.*,a.kind AS media,a.duration,CASE')
sub(' AS viewedbyme FROM posts p WHERE',' AS viewedbyme FROM posts p LEFT JOIN attachments a ON a.msg=p.id WHERE')
sub('WHERE (author=', 'WHERE (p.author=')
sub('const server=http.createServer',fs.readFileSync('endpoint.inc','utf8')+'\nconst server=http.createServer')
sub("img-src 'self' data:;","img-src 'self' data: blob:; media-src blob:;")
sub(' const p=req.url'," const p=req.url\n if(p==='/media')return await mediaEndpoint(req,res,send)")
sub("else if(b.action==='edit'&&body", "else if(b.action==='edit'&&(await q('SELECT msg FROM attachments WHERE msg=$1',m.id)).length)fail(400,'Запись нельзя редактировать')\n else if(b.action==='edit'&&body")
sub('if(m.seen)await q("UPDATE posts SET gone=1,edited=0,stamp=NULL,body=\'Сообщение удалено\' WHERE id=$1",m.id)',`if(m.seen)await transaction(async()=>{
   await q('DELETE FROM attachments WHERE msg=$1',m.id)
   await q("UPDATE posts SET gone=1,edited=0,stamp=NULL,body='Сообщение удалено' WHERE id=$1",m.id)
  })`)
fs.writeFileSync('../server.mjs',s)
s=fs.readFileSync('old-gateway.mjs','utf8')
sub('requestTimeout:15000','requestTimeout:150000')
sub(' const isPost=',` if(req.url==='/media'){
  if(req.method!=='POST'||req.headers.origin!==external||req.headers['content-type']!=='application/octet-stream')return fail(403)
  const meta=req.headers['x-volna-media']||''
  if(!/^[a-z0-9:-]{1,180}$/.test(meta))return fail(400)
  const len=Number(req.headers['content-length']||0)
  if(len>12582912)return fail(413)
  const opts=options(req)
  opts.headers['content-type']='application/octet-stream'
  opts.headers['x-volna-media']=meta
  const up=https.request(opts,r=>{
   res.writeHead(r.statusCode,{'content-type':r.headers['content-type']||'application/octet-stream','cache-control':'no-store','x-content-type-options':'nosniff'})
   r.on('error',()=>res.destroy());r.pipe(res)
  })
  up.setTimeout(120000,()=>up.destroy())
  up.on('error',()=>{if(!res.headersSent)fail(502)})
  req.on('aborted',()=>up.destroy())
  res.on('close',()=>up.destroy())
  req.pipe(up)
  return
 }
 const isPost=`)
fs.writeFileSync('gateway.mjs',s)

