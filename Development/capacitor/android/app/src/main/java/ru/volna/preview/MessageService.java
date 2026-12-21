package ru.volna.preview;

import android.app.*;
import android.content.*;
import android.os.*;
import java.util.*;
import java.util.concurrent.TimeUnit;
import org.json.*;
import okhttp3.*;
import java.io.IOException;

public final class MessageService extends Service {
    private static final String MSG="messages", LINK="connection";
    private static final int STATUS=40, NOTICE=41;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private final OkHttpClient client=new OkHttpClient.Builder().followRedirects(false)
        .followSslRedirects(false).pingInterval(28,TimeUnit.SECONDS).build();
    private final Runnable retry=this::connect;
    private NotificationManager manager;
    private SharedPreferences prefs;
    private String origin,session,activity;
    private WebSocket socket;
    private int attempts;
    private boolean stopped;
    private final Map<String,String> pending=new HashMap<>();
    private final Map<String,String> posted=new HashMap<>();
    private boolean loading;
    private final Runnable refresh=this::loadPreviews;

    @Override public IBinder onBind(Intent i){return null;}
    @Override public void onCreate(){
        super.onCreate();
        manager=getSystemService(NotificationManager.class);
        prefs=getSharedPreferences("message_state",MODE_PRIVATE);
        NotificationChannel messages=new NotificationChannel(MSG,"Сообщения",NotificationManager.IMPORTANCE_HIGH);
        messages.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        manager.createNotificationChannel(messages);
        NotificationChannel status=new NotificationChannel(LINK,"Фоновое соединение",NotificationManager.IMPORTANCE_LOW);
        status.setShowBadge(false);status.setSound(null,null);
        manager.createNotificationChannel(status);
        startForeground(STATUS,new Notification.Builder(this,LINK).setSmallIcon(R.drawable.volna_notice)
            .setContentTitle("Волна").setContentText("Получение сообщений в фоне")
            .setOngoing(true).setShowWhen(false).setOnlyAlertOnce(true).build());
    }
    @Override public int onStartCommand(Intent i,int flags,int id){
        String base=i==null?prefs.getString("origin",null):i.getStringExtra("origin");
        activity=i==null?prefs.getString("activity",null):i.getStringExtra("activity");
        if(base==null||activity==null||!(base.startsWith("https://")||base.equals("http://127.0.0.1:8787"))){
            stopSelf();return START_NOT_STICKY;
        }
        String key=ChatAlerts.session(base);
        if(key==null||!manager.areNotificationsEnabled()){stopSelf();return START_NOT_STICKY;}
        if(!key.equals(session)||!base.equals(origin)){
            if(socket!=null)socket.cancel();
            socket=null;pending.clear();posted.clear();loading=false;
            origin=base;session=key;
            prefs.edit().putString("origin",base).putString("activity",activity).apply();
            connect();
        }
        return START_STICKY;
    }
    private boolean authenticated(){
        if(stopped)return false;
        if(!manager.areNotificationsEnabled()||!session.equals(ChatAlerts.session(origin))){
            stopSelf();return false;
        }
        return true;
    }
    private Request.Builder request(String path){
        return new Request.Builder().url(origin+path).header("Origin",origin).header("Cookie",session);
    }
    private void connect(){
        if(socket!=null||!authenticated())return;
        socket=client.newWebSocket(request("/live").header("Cookie",session+"; volna_watch=1").build(),
            new WebSocketListener(){
                @Override public void onMessage(WebSocket w,String data){
                    ui.post(()->{if(socket==w&&authenticated())receive(data);});
                }
                @Override public void onFailure(WebSocket w,Throwable error,Response response){lost(w,0);}
                @Override public void onClosing(WebSocket w,int code,String reason){w.close(code,null);lost(w,code);}
                @Override public void onClosed(WebSocket w,int code,String reason){lost(w,code);}
            });
    }
    private void lost(WebSocket w,int code){
        ui.post(()->{
            if(stopped||w!=socket)return;
            socket=null;
            if(code==4001){stopSelf();return;}
            ui.postDelayed(retry,Math.min(60000,1500L<<Math.min(6,attempts++)));
        });
    }
    private void receive(String payload){
        try{
            JSONObject data=new JSONObject(payload);
            if(!"inbox".equals(data.optString("type")))return;
            attempts=0;
            JSONArray items=data.getJSONArray("unread");
            String user=data.getString("account");
            boolean same=user.equals(prefs.getString("user",""));
            long cursor=same?prefs.getLong("cursor",0):0,newest=cursor;
            Set<String> known=prefs.getStringSet("known",Collections.emptySet()),next=new HashSet<>();
            Map<String,String> fresh=new LinkedHashMap<>();
            for(int n=0;n<items.length();n++){
                JSONObject item=items.getJSONObject(n);
                String chat=item.getString("chat"),id=item.getString("id");
                long time=item.getLong("created");
                next.add(id);newest=Math.max(newest,time);
                if(same&&time>=cursor&&!known.contains(id))fresh.putIfAbsent(chat,id);
            }
            prefs.edit().putString("user",user).putLong("cursor",newest).putStringSet("known",next).apply();
            pending.values().retainAll(next);
            for(String chat:new HashSet<>(posted.keySet())){
                if(!next.contains(posted.get(chat))){manager.cancel(chat,NOTICE);posted.remove(chat);}
            }
            if(fresh.isEmpty())return;
            ChatAlerts.activeChat(origin,open->{
                if(!authenticated()||!user.equals(prefs.getString("user","")))return;
                fresh.remove(open);
                Set<String> unread=prefs.getStringSet("known",Collections.emptySet());
                fresh.values().retainAll(unread);
                pending.putAll(fresh);
                loadPreviews();
            });
        }catch(JSONException ignored){}
    }
    // The watch socket only supplies IDs. Fetch details once per batch, without sending read receipts.
    private void loadPreviews(){
        if(loading||pending.isEmpty()||!authenticated())return;
        ui.removeCallbacks(refresh);
        loading=true;
        String key=session;
        Map<String,String> batch=new HashMap<>(pending);
        Request req=request("/sync").post(RequestBody.create(MediaType.parse("application/json"),new byte[]{123,125})).build();
        client.newCall(req).enqueue(new Callback(){
            @Override public void onFailure(Call c,IOException e){complete(key,batch,null);}
            @Override public void onResponse(Call c,Response response){
                try(Response r=response){
                    if(!r.isSuccessful()||r.body()==null){complete(key,batch,null);return;}
                    JSONObject data=new JSONObject(r.body().string());
                    Map<String,String> names=new HashMap<>();
                    for(String field:new String[]{"people","rooms"}){
                        JSONArray list=data.getJSONArray(field);
                        for(int n=0;n<list.length();n++){
                            JSONObject item=list.getJSONObject(n);
                            names.put(item.getString("id"),item.getString("name"));
                        }
                    }
                    Map<String,String[]> result=new HashMap<>();
                    JSONArray posts=data.getJSONArray("posts");
                    for(int n=posts.length()-1;n>=0;n--){
                        JSONObject p=posts.getJSONObject(n);
                        String author=p.getString("author"),dest=p.getString("dest");
                        String chat=dest.equals(data.getJSONObject("me").getString("id"))?author:dest;
                        if(!p.getString("id").equals(batch.get(chat))||p.optInt("gone")!=0)continue;
                        String body=p.optString("body","").replaceFirst("^↩ [a-f0-9-]{36}\\n","")
                            .replaceFirst("^(Реакция .+) · [a-f0-9-]{36}$","$1")
                            .replaceFirst("^(Стикер · .+) \\[[a-z]+-[0-9]+\\]$","$1");
                        if(!chat.equals(author))body=names.getOrDefault(author,"Участник")+": "+body;
                        result.put(chat,new String[]{names.getOrDefault(chat,"Волна"),body});
                    }
                    complete(key,batch,result);
                }catch(IOException|JSONException e){complete(key,batch,null);}
            }
        });
    }
    private void complete(String key,Map<String,String> batch,Map<String,String[]> result){
        ui.post(()->{
            if(stopped||!key.equals(session)||!authenticated())return;
            loading=false;
            if(result==null){ui.postDelayed(refresh,5000);return;}
            ChatAlerts.activeChat(origin,open->{
                if(stopped||!key.equals(session)||!authenticated())return;
                for(String chat:batch.keySet()){
                    if(!pending.remove(chat,batch.get(chat)))continue;
                    String[] text=result.get(chat);
                    if(chat.equals(open)||text==null)continue;
                    Intent intent=new Intent().setClassName(this,activity).putExtra(ChatAlerts.CHAT,chat)
                        .setAction(getPackageName()+".CHAT."+chat)
                        .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
                    PendingIntent tap=PendingIntent.getActivity(this,0,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
                    Notification notice=new Notification.Builder(this,MSG).setSmallIcon(R.drawable.volna_notice)
                        .setCategory(Notification.CATEGORY_MESSAGE).setVisibility(Notification.VISIBILITY_PRIVATE)
                        .setContentTitle(text[0]).setContentText(text[1]).setColor(0xff22c8c0)
                        .setStyle(new Notification.BigTextStyle().bigText(text[1]))
                        .setContentIntent(tap).setAutoCancel(true).build();
                    manager.notify(chat,NOTICE,notice);posted.put(chat,batch.get(chat));
                }
                loadPreviews();
            });
        });
    }
    @Override public void onDestroy(){
        stopped=true;ui.removeCallbacksAndMessages(null);
        if(socket!=null)socket.cancel();
        client.dispatcher().cancelAll();client.connectionPool().evictAll();
        for(String chat:posted.keySet())manager.cancel(chat,NOTICE);
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
}
