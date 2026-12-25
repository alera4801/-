package ru.volna.preview;

import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.net.URL;
import java.util.Collections;
import javax.net.ssl.HttpsURLConnection;

final class GifLibrary {
    private static final android.util.LruCache<String,byte[]> cache=new android.util.LruCache<String,byte[]>(10*1024*1024){
        protected int sizeOf(String key,byte[] bytes){return bytes.length;}
    };
    static WebResourceResponse get(String path,String query){
        HttpsURLConnection c=null;
        try{
            boolean image=path.matches("[a-z]{2,20}/[a-zA-Z0-9_-]{1,90}\\.gif")&&query==null;
            if(!image&&!(path.matches("[a-z]{2,20}")&&query!=null&&query.matches("amount=[28]")))throw new IllegalArgumentException();
            String mime=image?"image/gif":"application/json";
            byte[] data=image?cache.get(path):null;
            if(data==null){
                c=(HttpsURLConnection)new URL("https://nekos.best/api/v2/"+path+(image?"":"?"+query)).openConnection();
                c.setConnectTimeout(6000);c.setReadTimeout(10000);c.setInstanceFollowRedirects(false);
                c.setRequestProperty("Accept",mime);
                c.setRequestProperty("User-Agent","Volna-Android/0.22 (GIF picker)");
                if(c.getResponseCode()!=200||c.getContentType()==null||!c.getContentType().split(";")[0].equalsIgnoreCase(mime))throw new java.io.IOException();
                try(java.io.InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                    byte[] buf=new byte[16384];
                    int limit=image?12582912:131072;
                    for(int n;(n=in.read(buf))!=-1;){
                        if(out.size()+n>limit)throw new java.io.IOException();
                        out.write(buf,0,n);
                    }
                    data=out.toByteArray();
                }
                if(image)cache.put(path,data);
            }
            return new WebResourceResponse(mime,image?null:"UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(data));
        }catch(Exception e){
            return new WebResourceResponse("text/plain","UTF-8",503,"Unavailable",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
        }finally{if(c!=null)c.disconnect();}
    }
}
