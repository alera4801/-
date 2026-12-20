const fs=require('fs')
const read=p=>fs.readFileSync('online/'+p,'utf8')
function write(f,s){fs.writeFileSync('push/'+f,s)}
let m=read('Main.java')
.replace(' WebView web;',fs.readFileSync('alerts-main.txt','utf8')+'\n WebView web;')
.replace('super.onCreate(state);','super.onCreate(state);NotifyService.channels(this);if(state==null)accept(getIntent());')
.replace('return !trusted(r.getUrl());',`if(r.isForMainFrame()&&trusted(r.getUrl())&&"/notification-settings".equals(r.getUrl().getPath())){
      settings();return true;
    }return !trusted(r.getUrl());`)
.replace('   public WebResourceResponse',`   public void onPageFinished(WebView v,String url){
    Uri u=Uri.parse(url);if(!trusted(u))return;
    inChat="/rooms.html".equals(u.getPath());
    if(inChat){CookieManager.getInstance().flush();enableAlerts();route();}
    else if(NotifyService.cookie()==null){stopService(new android.content.Intent(Main.this,NotifyService.class));target=null;}
   }
   public WebResourceResponse`)
.replace('if(code==7','if(code==8&&states.length>0&&states[0]==PackageManager.PERMISSION_GRANTED)enableAlerts();\n  if(code==7')
.replace('onPause(){CookieManager','onPause(){resumed=false;CookieManager')
.replace('super.onResume();web.onResume();','super.onResume();resumed=true;web.onResume();enableAlerts();')
.replace(' @Override protected void onDestroy()',` @Override protected void onStart(){super.onStart();NotifyService.visible=true;getSystemService(android.app.NotificationManager.class).cancel(41);}
 @Override protected void onStop(){NotifyService.visible=false;super.onStop();}
 @Override protected void onDestroy()`)
write('Main.java',m)
write('NotifyService.java',fs.readFileSync('NotifyService.java','utf8'))
write('AndroidManifest.xml',read('AndroidManifest.xml').replace('versionCode="16"','versionCode="17"').replace('0.13-online2','0.13-push')
.replace('<uses-feature',`<uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>
<uses-permission android:name="android.permission.FOREGROUND_SERVICE"/>
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_REMOTE_MESSAGING"/>
<uses-feature`)
.replace('<activity android:name=".Main"',`<service android:name=".NotifyService" android:exported="false" android:foregroundServiceType="remoteMessaging"/>
<activity android:name=".Main" android:launchMode="singleTask"`))
write('assets/rooms.js',read('assets/rooms.js')
.replace('<button id="tone">','<button id="pushSettings">Уведомления</button><button id="tone">')
.replace(" $('#tone').textContent=sound", " $('#pushSettings').onclick=()=>{location.href='/notification-settings'};\n $('#tone').textContent=sound")
.replace(' version=signature',' version=signature;queueMicrotask(()=>window.openRequested?.())')
+`
window.openRequested=()=>{
 if(!window.volnaRequested||!ready)return
 const i=state.findIndex(s=>s.id===window.volnaRequested)
 if(i<0)return
 window.volnaRequested=null
 if(sheet.open)sheet.close()
 location.hash='chat'+i
}
`)
write('build.ps1',read('build.ps1')
.replace('-d out\\classes Main.java','-classpath "..\\tools\\okhttp-3.14.9.jar;..\\tools\\okio-1.17.2.jar" -d out\\classes Main.java NotifyService.java')
.replace('out\\dex @classes','out\\dex @classes ..\\tools\\okhttp-3.14.9.jar ..\\tools\\okio-1.17.2.jar')
.replace('0.13-online2.apk','0.13-push.apk'))
