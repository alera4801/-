import {randomBytes,randomUUID} from 'node:crypto'
export async function seed(q,kdf) {
  await q('CREATE TABLE IF NOT EXISTS reactions (msg TEXT REFERENCES posts(id) ON DELETE CASCADE, person TEXT, emoji TEXT NOT NULL, PRIMARY KEY(msg,person))')
  await q('CREATE TABLE IF NOT EXISTS replies (msg TEXT PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE, parent TEXT REFERENCES posts(id) ON DELETE SET NULL)')
  for (const name of ['Маяк','Коралл']) {
    if ((await q('SELECT id FROM members WHERE handle=$1',name.toLowerCase())).length) continue
    const salt=randomBytes(16).toString('hex')
    const digest=(await kdf('volna-local-demo-'+name,salt)).toString('hex')
    await q('INSERT INTO members VALUES($1,$2,$3,$4,$5)',randomUUID(),name,name.toLowerCase(),salt,digest)
  }
  if (!(await q('SELECT id FROM accounts')).length)
    await q("INSERT INTO accounts VALUES($1,$2,'admin',$3,$4,$5)",randomUUID(),'Система',randomBytes(16).toString('hex'),randomBytes(32).toString('hex'),Date.now())
}

export async function decorate(q,posts,uid){
  const visible=new Map(posts.map(p=>[p.id,p]))
  for(const {msg,parent} of await q('SELECT msg,parent FROM replies')){
    const p=visible.get(msg), original=visible.get(parent)
    if(p&&!p.gone)p.replyTo=original&&!original.gone?parent:null
  }
  for(const {msg,emoji,total,mine} of await q('SELECT msg,emoji,count(*) AS total,max(person=$1) AS mine FROM reactions GROUP BY msg,emoji ORDER BY msg,emoji',uid)){
    const p=visible.get(msg)
    if(p&&!p.gone)(p.reactions??=[]).push({emoji,total,mine})
  }
}

export async function react(q,uid,m,emoji,fail){
  if(m.gone||(await q('SELECT 1 FROM hidden WHERE msg=$1 AND person=$2',m.id,uid)).length)fail(404,'Сообщение недоступно')
  if(!['❤️','👍','😂','😮','😢','🔥',''].includes(emoji))fail(400,'Неизвестная реакция')
  if(!emoji)await q('DELETE FROM reactions WHERE msg=$1 AND person=$2',m.id,uid)
  else await q('INSERT INTO reactions VALUES($1,$2,$3) ON CONFLICT(msg,person) DO UPDATE SET emoji=excluded.emoji',m.id,uid,emoji)
}
