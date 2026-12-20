import {randomBytes,randomUUID} from 'node:crypto'
export async function seed(q,kdf) {
  for (const name of ['Маяк','Коралл']) {
    if ((await q('SELECT id FROM members WHERE handle=$1',name.toLowerCase())).length) continue
    const salt=randomBytes(16).toString('hex')
    const digest=(await kdf('volna-local-demo-'+name,salt)).toString('hex')
    await q('INSERT INTO members VALUES($1,$2,$3,$4,$5)',randomUUID(),name,name.toLowerCase(),salt,digest)
  }
  if (!(await q('SELECT id FROM accounts')).length)
    await q("INSERT INTO accounts VALUES($1,$2,'admin',$3,$4,$5)",randomUUID(),'Система',randomBytes(16).toString('hex'),randomBytes(32).toString('hex'),Date.now())
}
