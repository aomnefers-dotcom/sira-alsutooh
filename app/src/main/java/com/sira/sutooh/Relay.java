package com.sira.sutooh;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * سيرفر صغير يشتغل داخل تلفون المضيف:
 * - يقدّم ملفات اللعبة بالـ HTTP (حتى اللي ما عنده التطبيق يلعب من المتصفح)
 * - يمرّر رسائل WebSocket بين المضيف (اللعبة على نفس التلفون) وباقي اللاعبين
 * بروتوكول المضيف: a|رسالة للكل ، o|رقم|رسالة لواحد ، k|رقم طرد
 * يوصل للمضيف: j|رقم دخل ، l|رقم طلع ، c|رقم|رسالة
 */
public class Relay {
    public interface Assets { InputStream open(String path) throws IOException; }

    private static final String GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
    private final int port;
    private final Assets assets;
    private ServerSocket server;
    private volatile boolean running;
    private volatile Conn host;
    private final Map<Integer, Conn> clients = new ConcurrentHashMap<>();
    private final AtomicInteger nextId = new AtomicInteger(1);

    public Relay(int port, Assets assets) { this.port = port; this.assets = assets; }

    public synchronized void start() throws IOException {
        if (running) return;
        server = new ServerSocket();
        server.setReuseAddress(true);
        server.bind(new InetSocketAddress(port));
        running = true;
        Thread t = new Thread(() -> {
            while (running) {
                try {
                    Socket s = server.accept();
                    s.setTcpNoDelay(true);
                    Thread h = new Thread(() -> handle(s), "sira-conn");
                    h.setDaemon(true);
                    h.start();
                } catch (IOException e) {
                    if (!running) break;
                }
            }
        }, "sira-accept");
        t.setDaemon(true);
        t.start();
    }

    public synchronized void stop() {
        running = false;
        try { if (server != null) server.close(); } catch (IOException ignored) { }
        Conn h = host; host = null;
        if (h != null) h.close();
        for (Conn c : clients.values()) {
            c.sendText("{\"t\":\"hostgone\"}");
            c.close();
        }
        clients.clear();
    }

    // ---------------- اتصال واحد ----------------
    private void handle(Socket s) {
        try {
            InputStream in = new BufferedInputStream(s.getInputStream());
            OutputStream out = s.getOutputStream();
            String head = readHead(in);
            if (head == null) { s.close(); return; }
            String[] lines = head.split("\r\n");
            String[] req = lines[0].split(" ");
            if (req.length < 2) { s.close(); return; }
            String key = null;
            boolean upgrade = false;
            for (int i = 1; i < lines.length; i++) {
                int c = lines[i].indexOf(':');
                if (c < 0) continue;
                String n = lines[i].substring(0, c).trim().toLowerCase();
                String v = lines[i].substring(c + 1).trim();
                if (n.equals("sec-websocket-key")) key = v;
                if (n.equals("upgrade") && v.toLowerCase().contains("websocket")) upgrade = true;
            }
            if (upgrade && key != null) {
                String accept = Base64.getEncoder().encodeToString(
                        MessageDigest.getInstance("SHA-1").digest((key + GUID).getBytes(StandardCharsets.US_ASCII)));
                String resp = "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n";
                out.write(resp.getBytes(StandardCharsets.US_ASCII));
                out.flush();
                Conn conn = new Conn(s, out, s.getInetAddress().isLoopbackAddress());
                try { wsLoop(conn, in); } finally { onClose(conn); }
            } else {
                serveFile(req[1], out);
                s.close();
            }
        } catch (Exception e) {
            try { s.close(); } catch (IOException ignored) { }
        }
    }

    private static String readHead(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int state = 0, c;
        while ((c = in.read()) != -1) {
            b.write(c);
            if (b.size() > 16384) return null;
            if (c == '\r' && (state == 0 || state == 2)) state++;
            else if (c == '\n' && (state == 1 || state == 3)) { state++; if (state == 4) return b.toString("UTF-8"); }
            else state = 0;
        }
        return null;
    }

    private void serveFile(String rawPath, OutputStream out) throws IOException {
        String p = rawPath;
        int q = p.indexOf('?'); if (q >= 0) p = p.substring(0, q);
        p = java.net.URLDecoder.decode(p, "UTF-8");
        if (p.equals("/") || p.isEmpty()) p = "/index.html";
        if (p.contains("..")) { writeStatus(out, 403, "Forbidden"); return; }
        byte[] data;
        try (InputStream f = assets.open(p.substring(1))) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[8192]; int n;
            while ((n = f.read(buf)) > 0) b.write(buf, 0, n);
            data = b.toByteArray();
        } catch (IOException e) { writeStatus(out, 404, "Not Found"); return; }
        String head = "HTTP/1.1 200 OK\r\nContent-Type: " + mime(p) + "\r\nContent-Length: " + data.length
                + "\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n";
        out.write(head.getBytes(StandardCharsets.US_ASCII));
        out.write(data);
        out.flush();
    }

    private static void writeStatus(OutputStream out, int code, String msg) throws IOException {
        out.write(("HTTP/1.1 " + code + " " + msg + "\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        out.flush();
    }

    private static String mime(String p) {
        if (p.endsWith(".html")) return "text/html; charset=utf-8";
        if (p.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (p.endsWith(".css")) return "text/css; charset=utf-8";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    // ---------------- WebSocket ----------------
    private void wsLoop(Conn c, InputStream in) throws IOException {
        ByteArrayOutputStream frag = new ByteArrayOutputStream();
        int fragOp = 0;
        while (running) {
            int b0 = in.read(); if (b0 < 0) return;
            int b1 = in.read(); if (b1 < 0) return;
            boolean fin = (b0 & 0x80) != 0;
            int op = b0 & 0x0F;
            boolean masked = (b1 & 0x80) != 0;
            long len = b1 & 0x7F;
            if (len == 126) len = ((long) readByte(in) << 8) | readByte(in);
            else if (len == 127) { len = 0; for (int i = 0; i < 8; i++) len = (len << 8) | readByte(in); }
            if (len > 1 << 20) return;
            byte[] mask = new byte[4];
            if (masked) for (int i = 0; i < 4; i++) mask[i] = (byte) readByte(in);
            byte[] data = new byte[(int) len];
            int off = 0;
            while (off < len) { int n = in.read(data, off, (int) len - off); if (n < 0) return; off += n; }
            if (masked) for (int i = 0; i < data.length; i++) data[i] ^= mask[i & 3];

            if (op == 8) { c.sendFrame(8, new byte[0]); return; }
            if (op == 9) { c.sendFrame(10, data); continue; }
            if (op == 10) continue;
            if (op == 0) { frag.write(data, 0, data.length); if (!fin) continue; data = frag.toByteArray(); frag.reset(); op = fragOp; }
            else if (!fin) { fragOp = op; frag.reset(); frag.write(data, 0, data.length); continue; }
            if (op == 1) onText(c, new String(data, StandardCharsets.UTF_8));
        }
    }

    private static int readByte(InputStream in) throws IOException { int v = in.read(); if (v < 0) throw new IOException("eof"); return v; }

    private void onText(Conn c, String msg) {
        if (c.id == 0 && !c.isHost) {
            if (msg.equals("@host") && c.loopback) {
                Conn old = host;
                host = c; c.isHost = true;
                if (old != null && old != c) old.close();
                return;
            }
            c.id = nextId.getAndIncrement();
            clients.put(c.id, c);
            Conn h = host;
            if (h != null) h.sendText("j|" + c.id);
        }
        if (c.isHost) {
            if (msg.length() < 2) return;
            char k = msg.charAt(0);
            if (k == 'a') {
                String pl = msg.substring(2);
                for (Conn x : clients.values()) x.sendText(pl);
            } else if (k == 'o') {
                int i = msg.indexOf('|', 2);
                if (i < 0) return;
                try {
                    Conn x = clients.get(Integer.parseInt(msg.substring(2, i)));
                    if (x != null) x.sendText(msg.substring(i + 1));
                } catch (NumberFormatException ignored) { }
            } else if (k == 'k') {
                try { Conn x = clients.get(Integer.parseInt(msg.substring(2))); if (x != null) x.close(); } catch (NumberFormatException ignored) { }
            }
        } else {
            Conn h = host;
            if (h != null) h.sendText("c|" + c.id + "|" + msg);
        }
    }

    private void onClose(Conn c) {
        c.close();
        if (c.isHost) {
            if (host == c) {
                host = null;
                for (Conn x : clients.values()) x.sendText("{\"t\":\"hostgone\"}");
            }
        } else if (c.id != 0) {
            clients.remove(c.id);
            Conn h = host;
            if (h != null) h.sendText("l|" + c.id);
        }
    }

    // ---------------- كائن الاتصال: إرسال بطابور مستقل ----------------
    private static class Conn {
        final Socket s; final OutputStream out; final boolean loopback;
        volatile int id = 0; volatile boolean isHost = false; volatile boolean closed = false;
        final LinkedBlockingQueue<byte[]> q = new LinkedBlockingQueue<>();

        Conn(Socket s, OutputStream out, boolean loopback) {
            this.s = s; this.out = out; this.loopback = loopback;
            Thread w = new Thread(() -> {
                try {
                    while (true) {
                        byte[] f = q.take();
                        if (f.length == 0) break;
                        out.write(f);
                        if (q.isEmpty()) out.flush();
                    }
                    out.flush();
                } catch (Exception ignored) { }
                try { s.close(); } catch (IOException ignored) { }
            }, "sira-writer");
            w.setDaemon(true);
            w.start();
        }

        void sendText(String t) { sendFrame(1, t.getBytes(StandardCharsets.UTF_8)); }

        void sendFrame(int op, byte[] p) {
            if (closed) return;
            if (q.size() > 300) q.clear(); // جهاز بطيء: نرمي القديم
            int n = p.length;
            byte[] f;
            if (n < 126) { f = new byte[2 + n]; f[1] = (byte) n; System.arraycopy(p, 0, f, 2, n); }
            else if (n < 65536) { f = new byte[4 + n]; f[1] = 126; f[2] = (byte) (n >> 8); f[3] = (byte) n; System.arraycopy(p, 0, f, 4, n); }
            else { f = new byte[10 + n]; f[1] = 127; for (int i = 0; i < 8; i++) f[9 - i] = (byte) ((long) n >> (8 * i)); System.arraycopy(p, 0, f, 10, n); }
            f[0] = (byte) (0x80 | op);
            q.offer(f);
        }

        // يرسل اللي بالطابور وبعدين يسكّر
        void close() {
            if (closed) return;
            closed = true;
            q.offer(new byte[0]);
        }
    }
}
