package ru.volna.preview;

import android.app.Activity;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.CookieManager;
import android.webkit.WebView;
import android.webkit.ValueCallback;
import org.json.JSONObject;

public final class ChatAlerts {
    static final String CHAT="volna.openChat";
    private static ChatAlerts visible;
    private Activity activity;
    private WebView view;
    private String origin;
    private boolean asked;
    private static final int CHECK_MESSAGES=724;
    private final Runnable ready=this::pageChanged;

    static String session(String origin) {
        String header=CookieManager.getInstance().getCookie(origin+"/");
        String name=origin.equals("http://127.0.0.1:8787")?"volna":"__Host-volna";
        if(header!=null)for(String item:header.split(";")){
            String part=item.trim();
            if(part.matches(name+"=[A-Za-z0-9_-]{43}"))return part;
        }
        return null;
    }

    public void resume(Activity a,WebView v,String base){
        activity=a;view=v;origin=base;visible=this;
        pageChanged();
    }
    public void pause(){
        if(visible==this)visible=null;
        if(view!=null)view.removeCallbacks(ready);
    }

    public void pageChanged(){
        if(visible!=this||view==null)return;
        view.removeCallbacks(ready);
        String url=view.getUrl();
        if(url==null||!url.startsWith(origin+"/"))return;
        String key=session(origin);
        if(key==null){
            activity.getSystemService(JobScheduler.class).cancel(CHECK_MESSAGES);
            activity.stopService(new Intent(activity,MessageService.class));
            activity.getSystemService(NotificationManager.class).cancelAll();
            return;
        }
        if(!url.startsWith(origin+"/rooms.html"))return;
        if(Build.VERSION.SDK_INT>=33&&activity.checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=PackageManager.PERMISSION_GRANTED){
            if(!asked){
                asked=true;
                activity.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},724);
            }
            return;
        }
        if(!activity.getSystemService(NotificationManager.class).areNotificationsEnabled())return;
        CookieManager.getInstance().flush();
        JobScheduler jobs=activity.getSystemService(JobScheduler.class);
        if(jobs.getPendingJob(CHECK_MESSAGES)==null){
            jobs.schedule(new JobInfo.Builder(CHECK_MESSAGES,new ComponentName(activity,MessageService.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPeriodic(15*60*1000L).build());
        }
        activity.startService(new Intent(activity,MessageService.class)
            .putExtra("origin",origin).putExtra("activity",activity.getClass().getName()));
        String chat=activity.getIntent().getStringExtra(CHAT);
        if(chat!=null&&chat.matches("[a-f0-9-]{36}")){
            view.evaluateJavascript("(()=>{if(typeof ready==='undefined'||!ready)return false;"+
                "const i=state.findIndex(s=>s.id==="+JSONObject.quote(chat)+");"+
                "if(i>=0)location.hash='chat'+i;return true})()",result->{
                if("true".equals(result))activity.getIntent().removeExtra(CHAT);
                else if(visible==this)view.postDelayed(ready,400);
            });
        }
    }

    static void activeChat(String origin,ValueCallback<String> reply){
        ChatAlerts a=visible;
        if(a==null||!origin.equals(a.origin)||a.view.getUrl()==null||!a.view.getUrl().startsWith(origin+"/rooms.html")){
            reply.onReceiveValue("");return;
        }
        a.view.evaluateJavascript("typeof active==='number' && !document.hidden && active>=0 ? state[active]?.id : null",
            result->reply.onReceiveValue(visible==a&&result!=null?result.replace("\"",""):""));
    }
}
