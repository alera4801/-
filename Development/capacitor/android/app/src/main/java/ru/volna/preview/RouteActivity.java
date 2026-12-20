package ru.volna.preview;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.TextView;
import android.webkit.CookieManager;
import java.io.InputStream;
import java.util.Scanner;
import org.json.JSONObject;

public final class RouteActivity extends Activity {
    static boolean hasSession(String origin) {
        String cookies=CookieManager.getInstance().getCookie(origin + "/");
        if(cookies==null)return false;
        for(String item:cookies.split(";")){
            if(item.trim().startsWith("__Host-volna="))return true;
        }
        return false;
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        TextView status = new TextView(this);
        status.setGravity(Gravity.CENTER);
        status.setBackgroundColor(0xff0b151f);
        status.setTextColor(0xff60efda);
        status.setText("Волна");
        status.setTextSize(26);
        setContentView(status);
        new Thread(() -> {
            boolean verified = false;
            try (InputStream in = getAssets().open("public/routes.json");
                 Scanner scanner = new Scanner(in,"UTF-8")) {
                JSONObject routes = new JSONObject(scanner.useDelimiter("\\A").next());
                String cloudflare=routes.getString("cloudflare");
                String tailscale=routes.getString("tailscale");
                boolean previous=hasSession(tailscale)&&!hasSession(cloudflare);
                verified=RouteProbe.useCloudflare(previous,
                    ()->RouteProbe.available(tailscale,null),
                    ()->RouteProbe.available(cloudflare,routes.optString("spki")));
            } catch (Exception unavailable) {
                // Other build variants use their configured Capacitor origin.
            }
            final boolean useCloudflare = verified;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                MainActivity.preferCloudflare = useCloudflare;
                startActivity(new Intent(this,MainActivity.class));
                finish();
            });
        }).start();
    }
}
