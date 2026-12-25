package ru.volna.preview;
import android.content.Intent;

import android.os.Bundle;
import android.net.ConnectivityManager;
import android.net.Network;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.graphics.Insets;
import android.view.View;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.CapConfig;
import android.webkit.*;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.InputStream;
import java.util.Scanner;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

public class MainActivity extends BridgeActivity {
    static boolean preferCloudflare;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService worker = Executors.newFixedThreadPool(2);
    private String tailscale, cloudflare, proof;
    private boolean usingCloudflare, busy, failed, foreground;
    private final ChatAlerts alerts=new ChatAlerts();
    private boolean probingBackup;
    private long nextProbe;
    private static long lastSwitch;
    private static final long SWITCH_GUARD=5000;

    private final Runnable monitor = this::check;
    private ConnectivityManager connectivity;
    private Network lastNetwork;
    private boolean networkChanged;
    // Observe the system default, including VPNs. Never bind to an underlying network.
    private final ConnectivityManager.NetworkCallback networks=new ConnectivityManager.NetworkCallback(){
        @Override public void onAvailable(Network network){
            if(lastNetwork!=null&&!lastNetwork.equals(network)){
                networkChanged=true;
                schedule(400);
            }
            lastNetwork=network;
        }
    };

    private AttachmentPicker picker;
    @Override protected void onActivityResult(int code,int status,Intent data){
        if(picker==null||!picker.result(code,status,data))super.onActivityResult(code,status,data);
    }
    @Override protected void load() {
        try (InputStream in = getAssets().open("public/routes.json");
             Scanner scanner = new Scanner(in,"UTF-8")) {
            JSONObject routes = new JSONObject(scanner.useDelimiter("\\A").next());
            tailscale = routes.getString("tailscale");
            cloudflare = routes.getString("cloudflare");
            proof = routes.getString("spki");
            usingCloudflare = preferCloudflare;
            preferCloudflare = false;
            String origin=usingCloudflare ? cloudflare : tailscale;
            config = new CapConfig.Builder(this).setServerUrl(origin)
                .setStartPath(RouteActivity.hasSession(origin) ? "/rooms.html" : "")
                .setWebContentsDebuggingEnabled(false).setLoggingEnabled(false).create();
        } catch (Exception missing) {
            tailscale = null;
        }
        if(tailscale!=null)picker=new AttachmentPicker(this,findViewById(com.getcapacitor.android.R.id.webview),tailscale,cloudflare);
        if(tailscale!=null && androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.WEB_MESSAGE_LISTENER)){
            String selected=usingCloudflare?cloudflare:tailscale;
            android.content.SharedPreferences quick=getSharedPreferences("quick-reactions",MODE_PRIVATE);
            androidx.webkit.WebViewCompat.addWebMessageListener(
                findViewById(com.getcapacitor.android.R.id.webview),"VolnaQuick",
                java.util.Collections.singleton(selected),(view,msg,source,main,reply)->{
                    if(!main || !(selected+"/rooms.html").equals(android.net.Uri.parse(
                        String.valueOf(view.getUrl())).buildUpon().fragment(null).clearQuery().build().toString()))return;
                    try{
                        JSONObject request=new JSONObject(msg.getData());
                        String id=request.getString("id");
                        if(!id.matches("[0-9a-f-]{36}"))return;
                        if(!request.has("data"))reply.postMessage(quick.getString(id,""));
                        else{
                            String data=request.getString("data");
                            if(data.length()<=1024)quick.edit().putString(id,data).apply();
                        }
                    }catch(org.json.JSONException ignored){}
                });
            androidx.webkit.WebViewCompat.addWebMessageListener(
                findViewById(com.getcapacitor.android.R.id.webview),"VolnaRoute",
                java.util.Collections.singleton(selected),(view,msg,source,main,reply)->{
                    if(main && "lost".equals(msg.getData()))probeBackup();
                });
        }
        super.load();
        if (tailscale == null) return;
        WaveSplash launch=new WaveSplash(this);
        addContentView(launch,new android.view.ViewGroup.LayoutParams(-1,-1));
        Runnable reveal=()->{
            if(launch.getParent() instanceof android.view.ViewGroup parent)parent.removeView(launch);
        };
        ui.postDelayed(reveal,5000);
        ui.postDelayed(startTimeout,12000);
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request){
                String origin=usingCloudflare?cloudflare:tailscale;
                android.net.Uri uri=request.getUrl();
                String path=uri.getEncodedPath();
                if("GET".equals(request.getMethod()) && origin.equals(uri.getScheme()+"://"+uri.getEncodedAuthority())
                    && path!=null && path.startsWith("/_gif/"))return GifLibrary.get(path.substring(6),uri.getEncodedQuery());
                if("GET".equals(request.getMethod()) && origin.equals(uri.getScheme()+"://"+uri.getEncodedAuthority())
                        && path!=null && java.util.Arrays.asList("/","/rooms.html","/rooms.js","/app.js","/style.css","/emoji.json").contains(path)){
                    String mime=path.endsWith(".json")?"application/json":path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":"text/html";
                    try{
                        InputStream file=getAssets().open("mobile/"+(path.equals("/")?"index.html":path.substring(1)));
                        java.util.HashMap<String,String> headers=new java.util.HashMap<>();
                        headers.put("Cache-Control","no-store");
                        headers.put("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' wss://"+uri.getEncodedAuthority()+"; img-src 'self' data: blob:; media-src blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
                        return new WebResourceResponse(mime,"UTF-8",200,"OK",headers,file);
                    }catch(java.io.IOException missing){return super.shouldInterceptRequest(view,request);}
                }
                return super.shouldInterceptRequest(view,request);
            }
            @Override public void onPageFinished(WebView view,String url){
                super.onPageFinished(view,url);
                if(url!=null&&url.startsWith((usingCloudflare?cloudflare:tailscale)+"/rooms.html"))
                    CookieManager.getInstance().flush();
                alerts.pageChanged();
            }
            @Override public void onPageCommitVisible(WebView v,String url){
                super.onPageCommitVisible(v,url);
                ui.removeCallbacks(reveal);
                reveal.run();
                ui.removeCallbacks(startTimeout);
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                super.onReceivedError(v,r,e);
                if (r.isForMainFrame() && e.getErrorCode()!=ERROR_FAILED_SSL_HANDSHAKE) lost();
            }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) {
                super.onReceivedHttpError(v,r,e);
                if (r.isForMainFrame() && e.getStatusCode()>=500) lost();
            }
        });
    }

    private final Runnable startTimeout=()->{
        if(foreground && bridge.getWebView().getProgress()<100)lost();
    };

    private void lost() {
        ui.removeCallbacks(startTimeout);
        failed=true;
        probeBackup();
        schedule(250);
    }

    private void schedule(long delay) {
        ui.removeCallbacks(monitor);
        if(foreground && tailscale!=null) ui.postDelayed(monitor,delay);
    }

    private void probeBackup(){
        if(!foreground || tailscale==null || probingBackup || isDestroyed())return;
        long now=android.os.SystemClock.elapsedRealtime();
        if(now<nextProbe)return;
        if(lastSwitch!=0 && now-lastSwitch<SWITCH_GUARD){
            ui.removeCallbacks(deferredProbe);
            ui.postDelayed(deferredProbe,SWITCH_GUARD-(now-lastSwitch));
            return;
        }
        probingBackup=true;
        worker.execute(()->{
            boolean available=RouteProbe.available(usingCloudflare?tailscale:cloudflare,usingCloudflare?null:proof);
            ui.post(()->{
                probingBackup=false;
                if(!foreground || isDestroyed() || isFinishing())return;
                if(!available){
                    nextProbe=android.os.SystemClock.elapsedRealtime()+1500;
                    schedule(1800);
                    return;
                }
                lastSwitch=android.os.SystemClock.elapsedRealtime();
                preferCloudflare=!usingCloudflare;
                foreground=false;
                ui.removeCallbacks(monitor);
                Toast.makeText(this,usingCloudflare?"Переход на Tailscale":"Переход на Cloudflare",Toast.LENGTH_SHORT).show();
                recreate();
            });
        });
    }
    private final Runnable deferredProbe=this::probeBackup;

    private void check() {
        if(!foreground)return;
        if(busy){schedule(750);return;}
        networkChanged=false;
        busy=true;
        worker.execute(()->{
            boolean ok=RouteProbe.available(usingCloudflare?cloudflare:tailscale,usingCloudflare?proof:null);
            ui.post(()->{
                busy=false;
                if(!foreground || isDestroyed())return;
                if(networkChanged){schedule(100);return;}
                if(!ok)probeBackup();
                if(ok && failed && !probingBackup){
                    failed=false;
                    bridge.getWebView().reload();
                }
                schedule(ok&&!failed?30000:2000);
            });
        });
    }

    @Override protected void onNewIntent(android.content.Intent intent){
        super.onNewIntent(intent);
        setIntent(intent);
        alerts.pageChanged();
    }

    @Override public void onResume(){
        super.onResume();
        foreground=true;
        if(tailscale!=null)alerts.resume(this,bridge.getWebView(),usingCloudflare?cloudflare:tailscale);
        schedule(1200);
    }
    @Override public void onPause(){
        foreground=false;
        alerts.pause();
        ui.removeCallbacks(deferredProbe);
        ui.removeCallbacks(monitor);
        if(tailscale!=null)CookieManager.getInstance().flush();
        super.onPause();
    }
    @Override public void onDestroy(){
        foreground=false;
        ui.removeCallbacksAndMessages(null);
        if(connectivity!=null)connectivity.unregisterNetworkCallback(networks);
        worker.shutdownNow();
        super.onDestroy();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                ChatBack.dispatch(bridge.getWebView(), () -> moveTaskToBack(true));
            }
        });
        connectivity=getSystemService(ConnectivityManager.class);
        connectivity.registerDefaultNetworkCallback(networks,ui);
        EdgeToEdge.enable(this);
        View content=findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(content,(v,insets)->{
            // Capacitor SystemBars already reserves the IME height on the decor view.
            // Apply only the remaining bars here and prevent a second WebView resize.
            int types=WindowInsetsCompat.Type.systemBars()|WindowInsetsCompat.Type.displayCutout();
            Insets safe=insets.getInsets(types);
            v.setPadding(safe.left,safe.top,safe.right,safe.bottom);
            return new WindowInsetsCompat.Builder(insets).setInsets(types|WindowInsetsCompat.Type.ime(),Insets.NONE).build();
        });
        ViewCompat.requestApplyInsets(content);
    }
}
