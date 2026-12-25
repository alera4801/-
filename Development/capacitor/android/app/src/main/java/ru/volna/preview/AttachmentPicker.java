package ru.volna.preview;

import android.app.Activity;
import android.content.Intent;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Collections;
import org.json.JSONObject;

final class AttachmentPicker {
    private static final int CONTACT=4312, SAVE=4313;
    private final Activity activity;
    private JavaScriptReplyProxy pending;
    private String origin, mediaId, session;
    private int request;
    AttachmentPicker(Activity activity, WebView view, String primary, String secondary) {
        this.activity=activity;
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        java.util.Set<String> origins=new java.util.HashSet<>();
        Collections.addAll(origins,primary,secondary);
        WebViewCompat.addWebMessageListener(view,"VolnaFiles",origins,(web,msg,source,main,reply)->{
            if(!main || web.getUrl()==null || !web.getUrl().startsWith(source.toString()+"/rooms.html"))return;
            if(pending!=null){reply.postMessage("{}");return;}
            pending=reply;
            try{
                if("contact".equals(msg.getData())){
                    request=CONTACT;
                    activity.startActivityForResult(new Intent(Intent.ACTION_PICK,Phone.CONTENT_URI),CONTACT);
                }else{
                    JSONObject data=new JSONObject(msg.getData());
                    mediaId=data.getString("id");
                    origin=source.toString();
                    session=ChatAlerts.session(origin);
                    if(session==null || !mediaId.matches("[0-9a-f-]{36}")){finish("{}");return;}
                    request=SAVE;
                    Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,data.getString("name"));
                    activity.startActivityForResult(save,SAVE);
                }
            }catch(Exception e){finish("{}");}
        });
    }
    private void finish(String result){
        JavaScriptReplyProxy reply=pending;
        pending=null;
        session=null;
        if(reply!=null)reply.postMessage(result);
    }
    boolean result(int code,int status,Intent intent){
        if(code!=CONTACT && code!=SAVE)return false;
        if(pending==null || code!=request)return true;
        if(status!=Activity.RESULT_OK || intent==null || intent.getData()==null ||
            !"content".equals(intent.getData().getScheme())){finish("{}");return true;}
        android.net.Uri uri=intent.getData();
        new Thread(()->{
            String result="{}";
            try{
                if(code==CONTACT){
                    try(android.database.Cursor c=activity.getContentResolver().query(uri,new String[]{Phone.DISPLAY_NAME,Phone.NUMBER},null,null,null)){
                        if(c!=null && c.moveToFirst())result=new JSONObject().put("name",c.getString(0)).put("phone",c.getString(1)).toString();
                    }
                }else{
                    download(uri);
                    result="{\"saved\":true}";
                }
            }catch(Exception ignored){}
            String message=result;
            activity.runOnUiThread(()->finish(message));
        }).start();
        return true;
    }
    private void download(android.net.Uri uri)throws Exception{
        if(!session.equals(ChatAlerts.session(origin)))throw new java.io.IOException();
        HttpURLConnection c=(HttpURLConnection)new URL(origin+"/media").openConnection();
        try{
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(60000);
            c.setRequestMethod("POST");
            c.setRequestProperty("Cookie",session);
            c.setRequestProperty("Origin",origin);
            c.setRequestProperty("Content-Type","application/octet-stream");
            c.setRequestProperty("X-Volna-Media","get:"+mediaId);
            if(c.getResponseCode()!=200 || !"application/octet-stream".equals(c.getContentType()))throw new java.io.IOException();
            try(java.io.InputStream in=c.getInputStream();java.io.OutputStream out=activity.getContentResolver().openOutputStream(uri)){
                byte[] buf=new byte[32768];
                int n,total=0;
                while((n=in.read(buf))!=-1){
                    total+=n;
                    if(total>12582912)throw new java.io.IOException();
                    out.write(buf,0,n);
                }
                if(total==0 || (c.getContentLength()>=0 && total!=c.getContentLength()))throw new java.io.IOException();
            }
        }finally{c.disconnect();}
    }
}
