   @Override public boolean onJsPrompt(WebView v,String url,String message,String value,JsPromptResult reply){
    if(!"volna-record".equals(message))return false;
    if(url==null||!trusted(Uri.parse(url))||!chatPage()||capturePrompt!=null||pending!=null||!("video".equals(value)||"audio".equals(value))){reply.cancel();return true;}
    wantsVideo="video".equals(value);
    ArrayList<String> missing=new ArrayList<>();
    if(!granted(Manifest.permission.RECORD_AUDIO))missing.add(Manifest.permission.RECORD_AUDIO);
    if(wantsVideo&&!granted(Manifest.permission.CAMERA))missing.add(Manifest.permission.CAMERA);
    capturePrompt=reply;
    if(missing.isEmpty())finishCapturePrompt();
    else requestPermissions(missing.toArray(new String[0]),9);
    return true;
   }

