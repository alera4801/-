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
