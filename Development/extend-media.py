from pathlib import Path
import sys
for name in sys.argv[1:]:
 p=Path(name)
 s=p.read_text()
 def change(a,b):
  global s
  assert s.count(a)==1,a
  s=s.replace(a,b)
 change("photo=kind==='image',video=kind==='video',","file=kind==='file',movie=kind==='movie',photo=kind==='image',video=movie||kind==='video',")
 change("(photo?container","(file?container!=='bin'||duration!==1:photo?container")
 change("['audio','video'].includes(kind)","['audio','video','movie'].includes(kind)")
 change('duration>(video?', 'duration>(video&&!movie?')
 change('const max=video?', 'const max=video||file?')
 change('cover=data.subarray(0,n),payload=data.subarray(n)',r'''cover=data.subarray(0,n)
  let payload=data.subarray(n),filename
  if(file){
   const length=data.length>=2?data.readUInt16BE(0):0
   if(!length||length>240||length+2>=data.length)return send(400,{error:'Проверьте файл'})
   try{filename=new TextDecoder('utf8',{fatal:true}).decode(data.subarray(2,2+length)).trim()}catch{}
   if(!filename||/[/\\\p{Cc}\p{Cf}]|^\.+$/u.test(filename))return send(400,{error:'Переименуйте файл'})
   payload=data.subarray(2+length)
  }''')
 change('if(payload.length<100','if(!file&&(payload.length<100')
 change("!==0xffd9)))return","!==0xffd9))))return")
 change("dest,photo?'Фото'","dest,file?filename:movie?'Видео':photo?'Фото'")
 change("kind,kind+'/'+container","kind,file?'application/octet-stream':(movie?'video':kind)+'/'+container")
 p.write_text(s)
