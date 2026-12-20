 JsPromptResult capturePrompt;
 boolean wantsVideo;
 boolean chatPage(){
  if(web==null||web.getUrl()==null)return false;
  Uri u=Uri.parse(web.getUrl());
  return trusted(u)&&"/rooms.html".equals(u.getPath());
 }
 boolean granted(String key){return checkSelfPermission(key)==PackageManager.PERMISSION_GRANTED;}
 void finishCapturePrompt(){
  JsPromptResult reply=capturePrompt;capturePrompt=null;
  if(reply==null)return;
  if(!chatPage()){reply.cancel();return;}
  reply.confirm(!granted(Manifest.permission.RECORD_AUDIO)?"mic":wantsVideo&&!granted(Manifest.permission.CAMERA)?"camera":"ok");
 }

