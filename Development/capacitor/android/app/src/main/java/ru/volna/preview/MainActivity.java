package ru.volna.preview;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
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
            config = new CapConfig.Builder(this).setServerUrl(usingCloudflare ? cloudflare : tailscale)
                .setWebContentsDebuggingEnabled(false).setLoggingEnabled(false).create();
        } catch (Exception missing) {
            tailscale = null;
        }
        super.load();
        if (tailscale == null) return;
        ui.postDelayed(startTimeout,12000);
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override public void onPageFinished(WebView view,String url){
                super.onPageFinished(view,url);
                if(url!=null&&url.startsWith((usingCloudflare?cloudflare:tailscale)+"/rooms.html"))
                    CookieManager.getInstance().flush();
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

    @Override public void onResume(){
        super.onResume();
        foreground=true;
        schedule(1200);
    }
    @Override public void onPause(){
        foreground=false;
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
        EdgeToEdge.enable(this);
    }
}
