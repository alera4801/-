package ru.volna.preview;

import android.os.Bundle;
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
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private String tailscale, cloudflare, proof;
    private boolean usingCloudflare, busy, failed, foreground;
    private final ChatAlerts alerts=new ChatAlerts();
    private int misses;
    private final Runnable monitor = this::check;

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
        super.load();
        if (tailscale == null) return;
        ui.postDelayed(startTimeout,12000);
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request){
                String origin=usingCloudflare?cloudflare:tailscale;
                android.net.Uri uri=request.getUrl();
                String path=uri.getEncodedPath();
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
        schedule(250);
    }

    private void schedule(long delay) {
        ui.removeCallbacks(monitor);
        if(foreground && tailscale!=null) ui.postDelayed(monitor,delay);
    }

    private void check() {
        if(busy || !foreground) return;
        busy=true;
        boolean force=failed;
        worker.execute(()->{
            boolean ok=RouteProbe.available(usingCloudflare?cloudflare:tailscale,usingCloudflare?proof:null);
            boolean switchNow=RouteProbe.shouldTryOther(force,ok,misses)
                && RouteProbe.available(usingCloudflare?tailscale:cloudflare,usingCloudflare?null:proof);
            ui.post(()->{
                busy=false;
                if(!foreground || isDestroyed())return;
                if(switchNow){
                    preferCloudflare=!usingCloudflare;
                    Toast.makeText(this, usingCloudflare?"Переход на Tailscale":"Переход на Cloudflare",Toast.LENGTH_LONG).show();
                    recreate();
                    return;
                }
                misses=ok?0:misses+1;
                if(ok && failed){
                    failed=false;
                    bridge.getWebView().loadUrl(usingCloudflare?cloudflare:tailscale);
                }
                schedule(ok&&!failed?30000:5000);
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
        ui.removeCallbacks(monitor);
        if(tailscale!=null)CookieManager.getInstance().flush();
        super.onPause();
    }
    @Override public void onDestroy(){
        foreground=false;
        ui.removeCallbacksAndMessages(null);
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
        EdgeToEdge.enable(this);
        View content=findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(content,(v,insets)->{
            int types=WindowInsetsCompat.Type.systemBars()|WindowInsetsCompat.Type.displayCutout()|WindowInsetsCompat.Type.ime();
            Insets safe=insets.getInsets(types);
            v.setPadding(safe.left,safe.top,safe.right,safe.bottom);
            return new WindowInsetsCompat.Builder(insets).setInsets(types,Insets.NONE).build();
        });
        ViewCompat.requestApplyInsets(content);
    }
}
