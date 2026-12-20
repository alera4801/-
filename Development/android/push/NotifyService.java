package ru.volna.spiral;
import android.app.*;
import android.content.*;
import android.os.*;
import android.webkit.CookieManager;
import android.content.pm.PackageManager;
import java.util.*;
import java.util.concurrent.TimeUnit;
import org.json.*;
import okhttp3.*;

public final class NotifyService extends Service {
 static final String MSG="messages", LINK="connection";
 static volatile boolean visible;
 private final Handler h=new Handler(Looper.getMainLooper());
 private final OkHttpClient client=new OkHttpClient.Builder().followRedirects(false).followSslRedirects(false).pingInterval(28,TimeUnit.SECONDS).build();
 private WebSocket socket;
 private NotificationManager nm;
 private SharedPreferences prefs;
 private int retries;
 private boolean ended;
 private String session;
 private final Runnable retry=this::connect;
 private final Runnable check=new Runnable(){public void run(){
  if(ended)return;
  if(!enabled(NotifyService.this)||!Objects.equals(session,cookie())){stopSelf();return;}
  h.postDelayed(this,30000);
 }};
 static boolean enabled(Context c){
  NotificationManager n=c.getSystemService(NotificationManager.class);
  NotificationChannel ch=n.getNotificationChannel(MSG);
  return c.getSharedPreferences("alerts",0).getBoolean("enabled",true)&&n.areNotificationsEnabled()&&(ch==null||ch.getImportance()!=0);
 }
 static String cookie(){
  String all=CookieManager.getInstance().getCookie(Main.BASE);
  if(all!=null)for(String part:all.split(";"))if(part.trim().matches("__Host-volna=[A-Za-z0-9_-]{43}"))return part.trim();
  return null;
 }
 static void channels(Context c){
  NotificationManager n=c.getSystemService(NotificationManager.class);
  NotificationChannel m=new NotificationChannel(MSG,"Новые сообщения",NotificationManager.IMPORTANCE_HIGH);
  m.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
  n.createNotificationChannel(m);
  NotificationChannel link=new NotificationChannel(LINK,"Соединение с Волной",NotificationManager.IMPORTANCE_LOW);
  link.setShowBadge(false);link.setSound(null,null);n.createNotificationChannel(link);
 }
 private PendingIntent open(String chat){
  Intent i=new Intent(this,Main.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
  if(chat!=null)i.putExtra("chat",chat);
  return PendingIntent.getActivity(this,chat==null?0:1,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
 }
 private Notification.Builder base(String channel,String info,String chat){
  return new Notification.Builder(this,channel).setSmallIcon(getResources().getIdentifier("mono","drawable",getPackageName()))
   .setContentTitle("Волна").setColor(0xff22c8c0).setVisibility(Notification.VISIBILITY_PRIVATE)
   .setContentText(info).setContentIntent(open(chat));
 }
 private Notification status(String text){
  return base(LINK,text,null).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).build();
 }
 public IBinder onBind(Intent i){return null;}
 public void onCreate(){
  super.onCreate();nm=getSystemService(NotificationManager.class);prefs=getSharedPreferences("alerts",0);channels(this);
  startForeground(40,status("Подключение к сообщениям…"));
 }
 public int onStartCommand(Intent i,int flags,int id){
  String key=cookie();
  if(key==null||!enabled(this)){stopSelf();return START_NOT_STICKY;}
  if(!key.equals(session)){
   if(socket!=null)socket.cancel();socket=null;session=key;retries=0;
   h.removeCallbacks(check);h.postDelayed(check,30000);
   connect();
  }
  return START_STICKY;
 }
 private void connect(){
  if(ended||socket!=null)return;
  if(!enabled(this)||!Objects.equals(session,cookie())){stopSelf();return;}
  h.removeCallbacks(retry);
  Request req=new Request.Builder().url(Main.BASE+"/live").header("Origin",Main.BASE)
    .header("Cookie",session+"; volna_watch=1").build();
  socket=client.newWebSocket(req,new WebSocketListener(){
   public void onMessage(WebSocket w,String json){h.post(()->{if(w==socket&&!ended)receive(json);});}
   public void onFailure(WebSocket w,Throwable e,Response r){lost(w,0);}
   public void onClosing(WebSocket w,int code,String reason){w.close(code,null);lost(w,code);}
   public void onClosed(WebSocket w,int code,String reason){lost(w,code);}
  });
 }
 private void lost(WebSocket w,int code){
  h.post(()->{
   if(ended||w!=socket)return;
   socket=null;
   if(code==4001){stopSelf();return;}
   nm.notify(40,status("Восстанавливаем соединение…"));
   h.postDelayed(retry,Math.min(60000,1500L<<Math.min(6,retries++)));
  });
 }
 private void receive(String json){
  try{
   JSONObject data=new JSONObject(json);
   if(!"inbox".equals(data.optString("type")))return;
   if(!enabled(this)||!Objects.equals(session,cookie())){stopSelf();return;}
   retries=0;
   nm.notify(40,status("Уведомления подключены"));
   JSONArray items=data.getJSONArray("unread");
   String account=data.getString("account");
   boolean same=account.equals(prefs.getString("user",""));
   long cursor=same?prefs.getLong("time",0):0;
   Set<String> known=prefs.getStringSet("ids",Collections.emptySet()),next=new HashSet<>();
   long newest=cursor;String target=null;
   for(int j=0;j<items.length();j++){
    JSONObject item=items.getJSONObject(j);
    String id=item.getString("id");long time=item.getLong("created");
    newest=Math.max(newest,time);next.add(id);
    if(target==null&&time>=cursor&&!known.contains(id))target=item.getString("chat");
   }
   prefs.edit().putString("user",account).putLong("time",newest).putStringSet("ids",next).apply();
   if(visible||items.length()==0||!same){nm.cancel(41);return;}
   if(target!=null){
    nm.notify(41,base(MSG,items.length()==1?"Новое сообщение":"Новые сообщения",target)
     .setAutoCancel(true).setCategory(Notification.CATEGORY_MESSAGE).build());
   }
  }catch(JSONException ignored){}
 }
 public void onDestroy(){
  ended=true;h.removeCallbacksAndMessages(null);if(socket!=null)socket.cancel();
  client.dispatcher().executorService().shutdown();client.connectionPool().evictAll();
  nm.cancel(41);stopForeground(true);super.onDestroy();
 }
}
