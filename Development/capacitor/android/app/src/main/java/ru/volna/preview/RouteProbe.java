package ru.volna.preview;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;
import java.util.UUID;
import javax.net.ssl.HttpsURLConnection;

final class RouteProbe {
    static boolean useCloudflare(boolean previousSession, java.util.function.BooleanSupplier tailscale,
                                 java.util.function.BooleanSupplier verifiedCloudflare) {
        // Keep a reachable signed-in origin during the upgrade from 0.17/0.18.
        if(previousSession && tailscale.getAsBoolean())return false;
        return verifiedCloudflare.getAsBoolean();
    }
    static boolean shouldTryOther(boolean failedPage,boolean reachable,int misses){
        return failedPage || (!reachable && misses>=1);
    }
    static boolean available(String origin, String spki) {
        HttpsURLConnection connection = null;
        try {
            String nonce = UUID.randomUUID().toString().replace("-", "");
            URL url = new URL(origin + (spki == null ? "/" : "/route/" + nonce));
            connection = (HttpsURLConnection) url.openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            connection.setConnectTimeout(5000);
            connection.setReadTimeout(5000);
            if (connection.getResponseCode() != 200) return false;
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            try (InputStream input = connection.getInputStream()) {
                byte[] chunk = new byte[2048];
                for (int n; (n = input.read(chunk)) != -1;) {
                    if (bytes.size() + n > 65536) return false;
                    bytes.write(chunk, 0, n);
                }
            }
            if (spki == null) return bytes.toString("UTF-8").contains("id=\"auth\"");
            Signature verifier = Signature.getInstance("SHA256withECDSA");
            verifier.initVerify(KeyFactory.getInstance("EC").generatePublic(
                new X509EncodedKeySpec(Base64.getDecoder().decode(spki))));
            verifier.update((url.getHost() + "|" + nonce).getBytes(StandardCharsets.UTF_8));
            return verifier.verify(bytes.toByteArray());
        } catch (Exception unavailable) {
            return false;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }
}
