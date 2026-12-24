import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;

public class SseMock {
    public static void main(String[] args) throws Exception {
        ServerSocket ss = new ServerSocket(8089);
        System.out.println("SseMock listening 8089");
        while (true) {
            Socket s = ss.accept();
            new Thread(() -> handle(s)).start();
        }
    }

    static void handle(Socket s) {
        try (Socket sock = s;
             BufferedReader in = new BufferedReader(
                     new InputStreamReader(sock.getInputStream(), StandardCharsets.UTF_8));
             OutputStream out = sock.getOutputStream()) {
            String line;
            String path = "";
            boolean chunkedBody = false;
            while ((line = in.readLine()) != null && !line.isEmpty()) {
                if (line.startsWith("POST")) path = line.split(" ")[1];
                if (line.toLowerCase().startsWith("transfer-encoding")) chunkedBody = true;
                System.out.println("REQHDR " + line);
            }
            System.out.println("PATH " + path + " chunkedBody=" + chunkedBody);
            if (chunkedBody) {
                while ((line = in.readLine()) != null) {
                    if (line.trim().isEmpty()) break;
                }
            }
            String reply = "你好，我是拉狗狗，你的智能助手，可以随时帮你解答问题。";
            String head = "HTTP/1.1 200 OK\r\n"
                    + "Content-Type: text/event-stream; charset=utf-8\r\n"
                    + "Transfer-Encoding: chunked\r\n"
                    + "\r\n";
            out.write(head.getBytes(StandardCharsets.UTF_8));
            out.flush();
            for (int i = 0; i < reply.length(); i += 3) {
                int next = Math.min(i + 3, reply.length());
                String piece = "data: {\"id\":\"chatcmpl-1\",\"object\":\"chat.completion.chunk\","
                        + "\"created\":1700000000,\"model\":\"deepseek-chat\","
                        + "\"choices\":[{\"index\":0,\"delta\":{\"content\":\""
                        + reply.substring(i, next) + "\"},\"finish_reason\":null}]}\n\n";
                writeChunk(out, piece.getBytes(StandardCharsets.UTF_8));
                System.out.println("SENT piece " + i);
                out.flush();
                Thread.sleep(1000);
            }
            String fin = "data: {\"id\":\"chatcmpl-1\",\"object\":\"chat.completion.chunk\","
                    + "\"created\":1700000000,\"model\":\"deepseek-chat\","
                    + "\"choices\":[{\"index\":0,\"delta\":{},\"finish_reason\":\"stop\"}]}\n\n";
            writeChunk(out, fin.getBytes(StandardCharsets.UTF_8));
            out.flush();
            writeChunk(out, "data: [DONE]\n\n".getBytes(StandardCharsets.UTF_8));
            out.flush();
            out.write("0\r\n\r\n".getBytes(StandardCharsets.UTF_8));
            out.flush();
            System.out.println("SENT done");
        } catch (Exception e) {
            System.out.println("ERR " + e);
        }
    }

    static void writeChunk(OutputStream out, byte[] data) throws IOException {
        out.write(Integer.toHexString(data.length).getBytes(StandardCharsets.UTF_8));
        out.write("\r\n".getBytes(StandardCharsets.UTF_8));
        out.write(data);
        out.write("\r\n".getBytes(StandardCharsets.UTF_8));
    }
}
