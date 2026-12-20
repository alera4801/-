 private ValueCallback<Uri[]> photoCallback;
 private void finishPhoto(Uri uri){
  ValueCallback<Uri[]> cb=photoCallback;photoCallback=null;
  if(cb!=null)cb.onReceiveValue(uri==null?null:new Uri[]{uri});
 }
 @Override protected void onActivityResult(int requestCode,int resultCode,android.content.Intent data){
  super.onActivityResult(requestCode,resultCode,data);
  if(requestCode!=28)return;
  Uri uri=resultCode==RESULT_OK&&data!=null?data.getData():null;
  try{
   if(uri!=null&&"content".equals(uri.getScheme())){
    String type=getContentResolver().getType(uri);
    if(type!=null&&type.startsWith("image/")){finishPhoto(uri);return;}
   }
  }catch(SecurityException ignored){}
  finishPhoto(null);
 }
