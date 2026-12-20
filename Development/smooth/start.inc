  let stage='доступ к микрофону'
  try{
   /*nativePermission*/
   if(!navigator.mediaDevices?.getUserMedia)throw new DOMException('','NotSupportedError')
   raw=await navigator.mediaDevices.getUserMedia({audio:true})
   if(done){release();return}
   source=new MediaStream(raw.getAudioTracks())
   if(video){
    stage='камера'
    await camera();if(done)return
    stage='подготовка видео'
    canvas=document.createElement('canvas');canvas.width=canvas.height=384
    if(canvas.captureStream)source.addTrack(canvas.captureStream(24).getVideoTracks()[0])
    else {source.addTrack(cam.getVideoTracks()[0]);flip.hidden=true}
   }else if(window.AudioContext){
    try{
     ctx2=new AudioContext();analyser=ctx2.createAnalyser();analyser.fftSize=256;level=new Uint8Array(analyser.frequencyBinCount)
     ctx2.createMediaStreamSource(raw).connect(analyser)
    }catch{analyser=null}
   }
   stage='формат записи'
   if(!window.MediaRecorder)throw new DOMException('','NotSupportedError')
   const formats=video?['video/webm;codecs=vp8,opus','video/webm','video/mp4']:['audio/webm;codecs=opus','audio/webm','audio/mp4']
   const rates={audioBitsPerSecond:48000,...(video?{videoBitsPerSecond:750000}:{})}
   let mimeType
   for(const format of [...formats,'']){
    try{
     if(format&&MediaRecorder.isTypeSupported&&!MediaRecorder.isTypeSupported(format))continue
     rec=new MediaRecorder(source,format?{mimeType:format,...rates}:rates)
     mimeType=rec.mimeType||format
     break
    }catch{}
   }
   if(!rec)throw new DOMException('','NotSupportedError')
   stage='запуск записи'

