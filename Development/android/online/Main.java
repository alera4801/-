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
 WebView web;
 PermissionRequest pending;
 boolean trusted(Uri uri){return "https".equals(uri.getScheme())&&"volna.tail6f9345.ts.net".equals(uri.getEncodedAuthority());}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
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
  w.setJavaScriptEnabled(true);w.setDomStorageEnabled(true);
  w.setAllowFileAccess(false);w.setAllowContentAccess(false);
  w.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return !trusted(r.getUrl());}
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
   public void onPermissionRequest(PermissionRequest r){
    if(!trusted(r.getOrigin())||pending!=null||!Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)){r.deny();return;}
    if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
    else{pending=r;requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},7);}
   }
   public void onPermissionRequestCanceled(PermissionRequest r){if(pending==r)pending=null;}
  });
  web.loadUrl(BASE+"/");
 }
 public void onRequestPermissionsResult(int code,String[] names,int[] states){
  super.onRequestPermissionsResult(code,names,states);
  if(code==7&&pending!=null){
   if(states.length>0&&states[0]==PackageManager.PERMISSION_GRANTED)pending.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
   else pending.deny();
   pending=null;
  }
 }
 @Override public void onBackPressed(){web.evaluateJavascript("typeof window.volnaBack==='function' && window.volnaBack()!==false",x->{if(!"true".equals(x))moveTaskToBack(true);});}
 @Override protected void onPause(){CookieManager.getInstance().flush();web.onPause();super.onPause();}
 @Override protected void onResume(){super.onResume();web.onResume();}
 @Override protected void onDestroy(){web.destroy();super.onDestroy();}
}

