// Only synthetic data in memory. Reloading starts a fresh conversation.
const demoUser = {id:'self', name:'Я', username:'demo'}
const demoPeer = {id:'echo', name:'Эхо · демо', username:'echo'}
const demoPosts = []
function demoPost(author, dest, body) {
  demoPosts.push({id:String(demoPosts.length+1), author, dest, body,
    created:Date.now(), delivered:1, seen:1})
}
demoPost('echo','self','Это локальный тест. Напишите текст, и я его повторю. При перезапуске диалог сбросится.')
async function demoRequest(path, options) {
  const json = (value,status=200) => new Response(JSON.stringify(value),{status})
  if(path==='sync') return json({me:demoUser, people:[demoUser,demoPeer], rooms:[], posts:demoPosts})
  if(path==='post'){
    const {dest,body,stamp,replyTo}=JSON.parse(options.body)
    if(dest==='echo' && !stamp && typeof body==='string' && body.trim()){
      demoPost('self','echo',body)
      if(replyTo)demoPosts.at(-1).replyTo=replyTo
      demoPost('echo','self',body)
      return json({ok:true})
    }
  }
  if(path==='modify'){
    const {action,id,emoji}=JSON.parse(options.body)
    const target=demoPosts.find(p=>p.id===id)
    if(action==='react'&&target){
      target.reactions=emoji?[{emoji,total:1,mine:1}]:[]
      return json({ok:true})
    }
  }
  if(path==='ack'||path==='logout') return json({ok:true})
  return json({error:'В демо доступен только текстовый диалог с Эхо.'},400)
}
