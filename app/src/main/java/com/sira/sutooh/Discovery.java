package com.sira.sutooh;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** المضيف يعلن عن غرفته على الشبكة، والباقين يسمعون ويشوفون الغرف */
public class Discovery {
    public static final int PORT = 8766;
    private static final String TAG = "SIRA1|";

    private volatile boolean listening, broadcasting;
    private DatagramSocket listenSock;
    private volatile String hostName = "";
    private volatile int hostPort = 8765;
    private final Map<String, Object[]> seen = new ConcurrentHashMap<>();

    public void startListening() {
        if (listening) return;
        listening = true;
        Thread t = new Thread(() -> {
            try {
                listenSock = new DatagramSocket(null);
                listenSock.setReuseAddress(true);
                listenSock.setBroadcast(true);
                listenSock.bind(new InetSocketAddress(PORT));
                byte[] buf = new byte[512];
                while (listening) {
                    DatagramPacket pk = new DatagramPacket(buf, buf.length);
                    listenSock.receive(pk);
                    String s = new String(pk.getData(), 0, pk.getLength(), StandardCharsets.UTF_8);
                    if (!s.startsWith(TAG)) continue;
                    String[] parts = s.substring(TAG.length()).split("\\|", 2);
                    if (parts.length < 2) continue;
                    int port;
                    try { port = Integer.parseInt(parts[0]); } catch (NumberFormatException e) { continue; }
                    String ip = pk.getAddress().getHostAddress();
                    seen.put(ip, new Object[]{parts[1], port, System.currentTimeMillis()});
                }
            } catch (Exception ignored) {
            } finally {
                listening = false;
                if (listenSock != null) listenSock.close();
            }
        }, "sira-listen");
        t.setDaemon(true);
        t.start();
    }

    public void startBroadcast(String name, int port) {
        hostName = name == null ? "" : name;
        hostPort = port;
        if (broadcasting) return;
        broadcasting = true;
        Thread t = new Thread(() -> {
            DatagramSocket s = null;
            try {
                s = new DatagramSocket();
                s.setBroadcast(true);
                while (broadcasting) {
                    byte[] msg = (TAG + hostPort + "|" + hostName).getBytes(StandardCharsets.UTF_8);
                    List<InetAddress> targets = broadcastAddrs();
                    try { targets.add(InetAddress.getByName("255.255.255.255")); } catch (Exception ignored) { }
                    for (InetAddress a : targets) {
                        try { s.send(new DatagramPacket(msg, msg.length, a, PORT)); } catch (Exception ignored) { }
                    }
                    Thread.sleep(800);
                }
            } catch (Exception ignored) {
            } finally {
                broadcasting = false;
                if (s != null) s.close();
            }
        }, "sira-bcast");
        t.setDaemon(true);
        t.start();
    }

    public void stopBroadcast() { broadcasting = false; }

    public void stop() {
        broadcasting = false;
        listening = false;
        if (listenSock != null) listenSock.close();
    }

    public static List<InetAddress> broadcastAddrs() {
        List<InetAddress> out = new ArrayList<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InterfaceAddress ia : ni.getInterfaceAddresses()) {
                    if (ia.getBroadcast() != null) out.add(ia.getBroadcast());
                }
            }
        } catch (Exception ignored) { }
        return out;
    }

    /** عناوين التلفون على الشبكة، أولها الأنسب (الهوتسبوت/الواي فاي) */
    public static String localIps() {
        List<String> good = new ArrayList<>(), other = new ArrayList<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                String n = ni.getName().toLowerCase();
                boolean cell = n.startsWith("rmnet") || n.startsWith("ccmni") || n.startsWith("pdp") || n.startsWith("dummy") || n.startsWith("tun");
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || a.isLoopbackAddress()) continue;
                    (cell ? other : good).add(a.getHostAddress());
                }
            }
        } catch (Exception ignored) { }
        good.addAll(other);
        return String.join(",", good);
    }

    public String hostsJson(String gateway) {
        StringBuilder sb = new StringBuilder("{\"hosts\":[");
        long now = System.currentTimeMillis();
        boolean first = true;
        for (Map.Entry<String, Object[]> e : seen.entrySet()) {
            Object[] v = e.getValue();
            if (now - (Long) v[2] > 3500) continue;
            if (!first) sb.append(',');
            first = false;
            sb.append("{\"ip\":\"").append(esc(e.getKey())).append("\",\"name\":\"").append(esc((String) v[0]))
              .append("\",\"port\":").append(v[1]).append('}');
        }
        sb.append("],\"gw\":\"").append(esc(gateway == null ? "" : gateway)).append("\"}");
        return sb.toString();
    }

    private static String esc(String s) {
        StringBuilder b = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 0x20) b.append(' ');
            else b.append(c);
        }
        return b.toString();
    }
}
