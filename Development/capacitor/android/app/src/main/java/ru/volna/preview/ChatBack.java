package ru.volna.preview;

import android.webkit.WebView;

public final class ChatBack {
    private ChatBack() {}

    public static void dispatch(WebView view, Runnable atRoot) {
        view.evaluateJavascript(
            "typeof window.volnaBack === 'function' && window.volnaBack() !== false",
            result -> {
                if (!"true".equals(result)) atRoot.run();
            });
    }
}
