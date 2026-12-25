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
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;

final class RouteProbe {
    static boolean useCloudflare(boolean previousSession, java.util.function.BooleanSupplier tailscale,
                                 java.util.function.BooleanSupplier verifiedCloudflare) {
        ExecutorService pool=Executors.newFixedThreadPool(2);
        CompletionService<Boolean> ready=new ExecutorCompletionService<>(pool);
        try {
            ready.submit(()->tailscale.getAsBoolean()?Boolean.FALSE:null);
            ready.submit(()->verifiedCloudflare.getAsBoolean()?Boolean.TRUE:null);
            Future<Boolean> first=ready.poll(6500,TimeUnit.MILLISECONDS);
            if(first==null)return false;
            Boolean winner=first.get();
            if(winner!=null && winner!=previousSession)return winner;
            // Give the preferred signed-in host a short grace period.
            Future<Boolean> second=ready.poll(winner==null?3500:450,TimeUnit.MILLISECONDS);
            Boolean alt=second==null?null:second.get();
            return Boolean.TRUE.equals(alt!=null?alt:winner);
        }catch(InterruptedException interrupted){
            Thread.currentThread().interrupt();
            return false;
        }catch(ExecutionException failed){
            return false;
        }finally{pool.shutdownNow();}
    }
    static boolean available(String origin, String spki) {
        HttpsURLConnection connection = null;
        try {
            String nonce = UUID.randomUUID().toString().replace("-", "");
            URL url = new URL(origin + (spki == null ? "/" : "/route/" + nonce));
            connection = (HttpsURLConnection) url.openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            connection.setConnectTimeout(3200);
            connection.setReadTimeout(3200);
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
