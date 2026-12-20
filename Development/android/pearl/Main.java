package ru.volna.spiral;
import android.app.Activity;
import android.os.Bundle;
import android.net.Uri;
import android.webkit.*;
import android.view.*;
import android.widget.*;
import android.content.pm.PackageManager;
import android.Manifest;
import java.util.*;
import java.io.*;

public class Main extends Activity {
 static final String BASE="https://volna.tail6f9345.ts.net";
 boolean inChat=false,resumed=false;
 String target;
 void route(){
  if(!inChat||target==null)return;
  String id=target;target=null;
  web.evaluateJavascript("window.volnaRequested='"+id+"';window.openRequested?.()",null);
 }
 void accept(android.content.Intent i){
  String id=i.getStringExtra("chat");
  if(id!=null&&id.matches("[0-9a-f-]{36}"))target=id;
 }
 @Override protected void onNewIntent(android.content.Intent i){super.onNewIntent(i);accept(i);route();}
 void enableAlerts(){
  if(!resumed||!inChat||NotifyService.cookie()==null)return;
  android.content.SharedPreferences pref=getSharedPreferences("alerts",0);
  if(!pref.getBoolean("enabled",true))return;
  if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
   if(!pref.getBoolean("asked",false)){
    pref.edit().putBoolean("asked",true).apply();
    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},8);
   }
   return;
  }
  if(NotifyService.enabled(this)){
   try{startForegroundService(new android.content.Intent(this,NotifyService.class));}
   catch(IllegalStateException ignore){Toast.makeText(this,"Откройте приложение для подключения уведомлений",Toast.LENGTH_SHORT).show();}
  }
 }
 void settings(){
  boolean enabled=NotifyService.enabled(this);
  new android.app.AlertDialog.Builder(this).setTitle("Уведомления")
   .setMessage((enabled?"Включены":"Выключены")+". В фоне Волна поддерживает соединение. Текст сообщений и имена скрыты.")
   .setPositiveButton(enabled?"Выключить":"Включить",(d,k)->{
    getSharedPreferences("alerts",0).edit().putBoolean("enabled",!enabled).apply();
    if(enabled)stopService(new android.content.Intent(this,NotifyService.class));
    else if(!NotifyService.enabled(this))systemSettings();
    else enableAlerts();
   }).setNeutralButton("Настройки Android",(d,k)->systemSettings()).setNegativeButton("Закрыть",null).show();
 }
 void systemSettings(){
  startActivity(new android.content.Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName()));
 }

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

 WebView web;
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

 PermissionRequest pending;
 boolean trusted(Uri uri){return "https".equals(uri.getScheme())&&"volna.tail6f9345.ts.net".equals(uri.getHost())&&uri.getUserInfo()==null&&(uri.getPort()==-1||uri.getPort()==443);}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);NotifyService.channels(this);if(state==null)accept(getIntent());
  FrameLayout root=new FrameLayout(this);
  root.setBackgroundColor(0xff0b151f);
  web=new WebView(this);
  root.addView(web);
  setContentView(root);
  if(android.os.Build.VERSION.SDK_INT>=30){
   root.setOnApplyWindowInsetsListener((v,insets)->{
    android.graphics.Insets a=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
    v.setPadding(a.left,a.top,a.right,a.bottom);return WindowInsets.CONSUMED;
   });
   getWindow().setDecorFitsSystemWindows(false);
  }
  web.setBackgroundColor(0xff0b151f);
  WebSettings w=web.getSettings();
  w.setMediaPlaybackRequiresUserGesture(false);w.setJavaScriptEnabled(true);w.setDomStorageEnabled(true);
  w.setAllowFileAccess(false);w.setAllowContentAccess(false);
  w.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){if(r.isForMainFrame()&&trusted(r.getUrl())&&"/notification-settings".equals(r.getUrl().getPath())){
      settings();return true;
    }return !trusted(r.getUrl());}
   public void onPageFinished(WebView v,String url){
    Uri u=Uri.parse(url);if(!trusted(u))return;
    inChat="/rooms.html".equals(u.getPath());
    if(inChat){CookieManager.getInstance().flush();enableAlerts();route();}
    else if(NotifyService.cookie()==null){stopService(new android.content.Intent(Main.this,NotifyService.class));target=null;}
   }
   public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
    Uri u=r.getUrl();
    if(!trusted(u))return new WebResourceResponse("text/plain","utf-8",new ByteArrayInputStream(new byte[0]));
    if(!"GET".equals(r.getMethod()))return null;
    String p=u.getPath();
    if("/".equals(p)||"/rooms.html".equals(p))return null;
    if(!Arrays.asList("/index.html","/rooms.html","/rooms.js","/app.js","/style.css","/fish.svg").contains(p))return new WebResourceResponse("text/plain","utf-8",new ByteArrayInputStream(new byte[0]));
    String mime=p.endsWith(".js")?"application/javascript":p.endsWith(".css")?"text/css":p.endsWith(".svg")?"image/svg+xml":"text/html";
    try{
     Map<String,String> headers=new HashMap<>();
     headers.put("Cache-Control","no-store");
     headers.put("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src blob:; connect-src 'self' wss://volna.tail6f9345.ts.net; base-uri 'none'; form-action 'none'");
     return new WebResourceResponse(mime,"utf-8",200,"OK",headers,getAssets().open(p.substring(1)));
    }catch(IOException e){return new WebResourceResponse("text/plain","utf-8",new ByteArrayInputStream(new byte[0]));}
   }
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
    if(!inChat||view.getUrl()==null||!trusted(Uri.parse(view.getUrl())))return false;
    finishPhoto(null);photoCallback=callback;
    android.content.Intent pick=new android.content.Intent(android.content.Intent.ACTION_OPEN_DOCUMENT);
    pick.addCategory(android.content.Intent.CATEGORY_OPENABLE);
    pick.setType("image/*");
    try{startActivityForResult(pick,28);}catch(android.content.ActivityNotFoundException e){finishPhoto(null);}
    return true;
   }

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

   public void onPermissionRequest(PermissionRequest r){
    if(!chatPage()||!trusted(r.getOrigin())||pending!=null){r.deny();return;}
    ArrayList<String> need=new ArrayList<>();
    for(String resource:r.getResources()){
     String permission;
     if(PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource))permission=Manifest.permission.RECORD_AUDIO;
     else if(PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource))permission=Manifest.permission.CAMERA;
     else{r.deny();return;}
     if(checkSelfPermission(permission)!=PackageManager.PERMISSION_GRANTED)need.add(permission);
    }
    if(need.isEmpty())r.grant(r.getResources());
    else{pending=r;requestPermissions(need.toArray(new String[0]),7);}
   }

   public void onPermissionRequestCanceled(PermissionRequest r){if(pending==r)pending=null;}
  });
  web.loadUrl(BASE+"/");
 }
 public void onRequestPermissionsResult(int code,String[] names,int[] states){
  super.onRequestPermissionsResult(code,names,states);
  if(code==8&&states.length>0&&states[0]==PackageManager.PERMISSION_GRANTED)enableAlerts();
  if(code==9)finishCapturePrompt();
  if(code==7&&pending!=null){
   boolean ok=states.length>0&&chatPage();for(int state:states)ok&=state==PackageManager.PERMISSION_GRANTED;
   if(ok)pending.grant(pending.getResources());
   else pending.deny();
   pending=null;
  }
 }
 @Override public void onBackPressed(){web.evaluateJavascript("typeof window.volnaBack==='function' && window.volnaBack()!==false",x->{if(!"true".equals(x))moveTaskToBack(true);});}
 @Override protected void onPause(){resumed=false;CookieManager.getInstance().flush();web.onPause();super.onPause();}
 @Override protected void onResume(){super.onResume();resumed=true;web.onResume();enableAlerts();}
 @Override protected void onStart(){super.onStart();NotifyService.visible=true;getSystemService(android.app.NotificationManager.class).cancel(41);}
 @Override protected void onStop(){NotifyService.visible=false;super.onStop();}
 @Override protected void onDestroy(){if(capturePrompt!=null){capturePrompt.cancel();capturePrompt=null;}finishPhoto(null);web.destroy();super.onDestroy();}
}

