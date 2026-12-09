package com.cafepos.tablet;

import android.content.res.AssetManager;
import android.util.Log;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Tableti i pavarur si "kompjuter" për telefonat e kamarierëve.
 *
 * Një server i vogël HTTP në portin 3939 (si PC-ja). Kërkesat /api/* i kalohen
 * aplikacionit (JavaScript) me ngjarjen "request"; JavaScript-i i përgjigjet me
 * respond({ id, status, body }). Faqet e tjera (GET) shërbehen nga skedarët e
 * aplikacionit, që programi të hapet edhe nga shfletuesi i telefonit.
 */
@CapacitorPlugin(name = "PhoneServer")
public class PhoneServerPlugin extends Plugin {

    private static final String TAG = "PhoneServer";
    private static final int MAX_BODY = 5 * 1024 * 1024;
    private static final long TIMEOUT_S = 20;

    private static class Pending {
        final CountDownLatch latch = new CountDownLatch(1);
        volatile int status = 504;
        volatile String body = "{\"error\":\"Tableti nuk u përgjigj\"}";
    }

    private volatile ServerSocket server;
    private ExecutorService pool;
    private int port = 3939;
    private final AtomicLong ids = new AtomicLong();
    private final Map<String, Pending> pending = new ConcurrentHashMap<>();

    // ── Metodat për JavaScript ──────────────────────────────────────────

    @PluginMethod
    public void start(PluginCall call) {
        int wanted = call.getInt("port", 3939);
        synchronized (this) {
            if (server != null && !server.isClosed() && wanted == port) {
                call.resolve(state());
                return;
            }
            closeServer();
            try {
                ServerSocket s = new ServerSocket();
                s.setReuseAddress(true);
                s.bind(new InetSocketAddress(wanted));
                server = s;
                port = wanted;
                pool = Executors.newFixedThreadPool(8);
                Thread t = new Thread(() -> acceptLoop(s), "PhoneServer-accept");
                t.setDaemon(true);
                t.start();
            } catch (IOException e) {
                Log.e(TAG, "start", e);
                closeServer();
                call.reject("Porti " + wanted + " është i zënë ose nuk lejohet: " + e.getMessage());
                return;
            }
        }
        call.resolve(state());
    }

    @PluginMethod
    public void stop(PluginCall call) {
        synchronized (this) { closeServer(); }
        call.resolve(state());
    }

    @PluginMethod
    public void info(PluginCall call) {
        call.resolve(state());
    }

    @PluginMethod
    public void respond(PluginCall call) {
        String id = call.getString("id");
        Pending p = id == null ? null : pending.get(id);
        if (p != null) {
            p.status = call.getInt("status", 200);
            String body = call.getString("body");
            p.body = body != null ? body : "null";
            p.latch.countDown();
        }
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        synchronized (this) { closeServer(); }
    }

    // ── Serveri ─────────────────────────────────────────────────────────

    private JSObject state() {
        JSObject o = new JSObject();
        boolean running = server != null && !server.isClosed();
        o.put("running", running);
        o.put("port", port);
        JSArray list = new JSArray();
        for (String a : addresses()) list.put(a);
        o.put("addresses", list);
        return o;
    }

    private void closeServer() {
        if (server != null) {
            try { server.close(); } catch (IOException ignored) {}
            server = null;
        }
        if (pool != null) { pool.shutdownNow(); pool = null; }
        for (Pending p : pending.values()) p.latch.countDown();
        pending.clear();
    }

    private void acceptLoop(ServerSocket s) {
        while (!s.isClosed()) {
            try {
                Socket c = s.accept();
                c.setSoTimeout(15000);
                ExecutorService p = pool;
                if (p == null) { c.close(); continue; }
                p.execute(() -> handle(c));
            } catch (IOException e) {
                if (!s.isClosed()) Log.w(TAG, "accept", e);
            } catch (Exception e) {
                Log.w(TAG, "accept", e);
            }
        }
    }

    private void handle(Socket c) {
        try (Socket sock = c) {
            InputStream in = sock.getInputStream();
            OutputStream out = sock.getOutputStream();

            String head = readHead(in);
            if (head == null) return;
            String[] lines = head.split("\r\n");
            String[] first = lines[0].split(" ");
            if (first.length < 2) { write(out, 400, "text/plain", bytes("Bad request")); return; }
            String method = first[0].toUpperCase(Locale.ROOT);
            String path = first[1];

            Map<String, String> headers = new HashMap<>();
            for (int i = 1; i < lines.length; i++) {
                int k = lines[i].indexOf(':');
                if (k > 0) headers.put(lines[i].substring(0, k).trim().toLowerCase(Locale.ROOT), lines[i].substring(k + 1).trim());
            }

            if (method.equals("OPTIONS")) { write(out, 204, "text/plain", new byte[0]); return; }

            String body = "";
            if (method.equals("POST")) {
                int len = 0;
                try { len = Integer.parseInt(headers.getOrDefault("content-length", "0")); } catch (NumberFormatException ignored) {}
                if (len < 0 || len > MAX_BODY) { write(out, 413, "application/json", bytes("{\"error\":\"too large\"}")); return; }
                byte[] buf = new byte[len];
                int off = 0;
                while (off < len) {
                    int n = in.read(buf, off, len - off);
                    if (n < 0) break;
                    off += n;
                }
                body = new String(buf, 0, off, StandardCharsets.UTF_8);
            }

            String clean = path.split("\\?")[0];
            if (clean.startsWith("/api/")) {
                forwardToApp(out, method, clean, headers.getOrDefault("x-cafepos-code", ""), body,
                    sock.getInetAddress() != null ? sock.getInetAddress().getHostAddress() : "");
                return;
            }
            if (method.equals("GET")) { serveAsset(out, clean); return; }
            write(out, 404, "application/json", bytes("{\"error\":\"Not found\"}"));
        } catch (Exception e) {
            Log.w(TAG, "handle", e);
        }
    }

    private void forwardToApp(OutputStream out, String method, String path, String code, String body, String ip) throws IOException {
        String id = String.valueOf(ids.incrementAndGet());
        Pending p = new Pending();
        pending.put(id, p);
        try {
            JSObject ev = new JSObject();
            ev.put("id", id);
            ev.put("method", method);
            ev.put("path", path);
            ev.put("code", code);
            ev.put("body", body);
            ev.put("ip", ip);
            notifyListeners("request", ev);
            try { p.latch.await(TIMEOUT_S, TimeUnit.SECONDS); } catch (InterruptedException ignored) {}
            write(out, p.status, "application/json; charset=utf-8", bytes(p.body));
        } finally {
            pending.remove(id);
        }
    }

    private void serveAsset(OutputStream out, String path) throws IOException {
        String rel = path;
        try { rel = java.net.URLDecoder.decode(path, "UTF-8"); } catch (Exception ignored) {}
        if (rel.equals("/") || rel.isEmpty()) rel = "/index.html";
        if (rel.contains("..")) { write(out, 403, "text/plain", bytes("Forbidden")); return; }
        AssetManager am = getContext().getAssets();
        try (InputStream a = am.open("public" + rel)) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = a.read(buf)) > 0) b.write(buf, 0, n);
            write(out, 200, mime(rel), b.toByteArray());
        } catch (IOException e) {
            write(out, 404, "text/plain", bytes("Not found"));
        }
    }

    // ── Ndihmës ─────────────────────────────────────────────────────────

    /** Lexon kokën e kërkesës deri te rreshti bosh (maks. 16 KB). */
    private static String readHead(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int last4 = 0;
        while (b.size() < 16384) {
            int ch = in.read();
            if (ch < 0) return b.size() > 0 ? b.toString("UTF-8") : null;
            b.write(ch);
            last4 = (last4 << 8) | (ch & 0xff);
            if (last4 == 0x0d0a0d0a) break;
        }
        String s = b.toString("UTF-8");
        return s.endsWith("\r\n\r\n") ? s.substring(0, s.length() - 4) : s;
    }

    private static void write(OutputStream out, int status, String type, byte[] data) throws IOException {
        String head = "HTTP/1.1 " + status + " " + reason(status) + "\r\n"
            + "Content-Type: " + type + "\r\n"
            + "Content-Length: " + data.length + "\r\n"
            + "Access-Control-Allow-Origin: *\r\n"
            + "Access-Control-Allow-Headers: Content-Type, X-Cafepos-Code\r\n"
            + "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
            + "Access-Control-Allow-Private-Network: true\r\n"
            + "Cache-Control: no-store\r\n"
            + "Connection: close\r\n\r\n";
        out.write(head.getBytes(StandardCharsets.UTF_8));
        out.write(data);
        out.flush();
    }

    private static byte[] bytes(String s) { return s.getBytes(StandardCharsets.UTF_8); }

    private static String reason(int s) {
        switch (s) {
            case 200: return "OK";
            case 204: return "No Content";
            case 400: return "Bad Request";
            case 401: return "Unauthorized";
            case 403: return "Forbidden";
            case 404: return "Not Found";
            case 413: return "Payload Too Large";
            case 429: return "Too Many Requests";
            case 504: return "Gateway Timeout";
            default:  return "OK";
        }
    }

    private static String mime(String p) {
        String l = p.toLowerCase(Locale.ROOT);
        if (l.endsWith(".html")) return "text/html; charset=utf-8";
        if (l.endsWith(".js") || l.endsWith(".mjs")) return "text/javascript";
        if (l.endsWith(".css")) return "text/css";
        if (l.endsWith(".svg")) return "image/svg+xml";
        if (l.endsWith(".png")) return "image/png";
        if (l.endsWith(".jpg") || l.endsWith(".jpeg")) return "image/jpeg";
        if (l.endsWith(".ico")) return "image/x-icon";
        if (l.endsWith(".wasm")) return "application/wasm";
        if (l.endsWith(".json")) return "application/json";
        if (l.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    /** Adresat IPv4 të tabletit në WiFi ose hotspot (pa 127.0.0.1). */
    private static java.util.List<String> addresses() {
        java.util.List<String> out = new java.util.ArrayList<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a instanceof Inet4Address && !a.isLoopbackAddress()) {
                        String name = ni.getName() == null ? "" : ni.getName();
                        // rrjeti celular (rmnet) nuk vlen për telefonat në lokal
                        if (name.startsWith("rmnet") || name.startsWith("ccmni")) continue;
                        out.add(a.getHostAddress());
                    }
                }
            }
        } catch (Exception ignored) {}
        return out;
    }
}
