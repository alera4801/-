const fs=require('fs')
const edit=(f,fn)=>fs.writeFileSync(f,fn(fs.readFileSync(f,'utf8')))
edit('Main.java',s=>s.replace('if("/".equals(p))p="/index.html";','if("/".equals(p)||"/rooms.html".equals(p))return null;'))
edit('qa-build.cjs',s=>s.replace("['/','/rooms.js','/rooms.html','/app.js'","['/rooms.js','/app.js'"))
edit('prepare.cjs',s=>s.replace("write('rooms.js',js+", "write('rooms.js','document.head.appendChild(document.createElement(\"style\")).textContent='+JSON.stringify(read('voice.css'))+';\\n'+js+").replace("for(const f of ['style.css','app.js'])","write('app.js', 'document.querySelector(\"#join > svg\")?.replaceWith(document.createRange().createContextualFragment('+JSON.stringify(wave.replace('<svg ', '<svg style=\"width:76px;height:76px;color:#35dfdd\" '))+'));\\n'+read('../public/app.js'))\nfor(const f of ['style.css'])"))
edit('voice.js',s=>s.replace("url=URL.createObjectURL(new Blob(chunks,{type:rec.mimeType}))","url=new Blob(chunks,{type:rec.mimeType})").replace("if(url)URL.revokeObjectURL(url)","url=null").replace("  audio=new Audio(url)","").replace(/  let analyzer,bins[^]*?  \$\('#discardRec'\)/, `  let analyzer,bins,buffer,source,offset=0,base=0
  function paint(t){seek.value=t;elapsed.textContent=clock(t)}
  function pause(){
   if(source){offset=Math.min(duration,ctx.currentTime-base);source.onended=null;source.stop();source.disconnect();source=null}
   cancelAnimationFrame(frame);button(false);bars.forEach(b=>b.style.transform='')
  }
  audio={pause}
  function animate(){
   if(!source||closed)return
   paint(ctx.currentTime-base)
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    analyzer.getByteFrequencyData(bins)
    bars.forEach((b,i)=>b.style.transform='scaleY('+(.56+bins[2+i*3]/510)+')')
   }
   frame=requestAnimationFrame(animate)
  }
  async function play(){
   if(source){pause();return}
   btn.disabled=true
   try{
    if(!ctx){ctx=new AudioContext();analyzer=ctx.createAnalyser();analyzer.fftSize=512;bins=new Uint8Array(analyzer.frequencyBinCount);analyzer.connect(ctx.destination)}
    await ctx.resume()
    if(!buffer)buffer=await ctx.decodeAudioData(await url.arrayBuffer())
    if(closed||!btn.isConnected)return
    duration=buffer.duration;seek.max=duration
    if(offset>=duration)offset=0
    source=ctx.createBufferSource();source.buffer=buffer;source.connect(analyzer)
    source.onended=()=>{source=null;pause();offset=0;paint(0)}
    base=ctx.currentTime-offset;source.start(0,offset);button(true);animate()
   }catch{if(!closed&&btn.isConnected)sheet.querySelector('.voiceNote').textContent='Не удалось воспроизвести запись.'}
   finally{btn.disabled=false}
  }
  btn.onclick=play
  seek.oninput=()=>{const resume=!!source;pause();offset=Number(seek.value);paint(offset);if(resume)play()}
  $('#discardRec')`))

