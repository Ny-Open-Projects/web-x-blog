package com.itzixi;

import cn.hutool.json.JSONArray;
import cn.hutool.json.JSONObject;
import cn.hutool.json.JSONUtil;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;

/**
 * 迷你 MCP stdio 服务器（课程验证用，非官方 SDK 实现）：
 * 从 stdin 逐行读 JSON-RPC 2.0 请求，向 stdout 写响应。
 * 提供两个工具：write_text_file、server_info。
 */
public class MiniStdioServer {

    public static void main(String[] args) throws Exception {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        String line;
        while ((line = in.readLine()) != null) {
            if (line.isBlank()) continue;
            JSONObject msg;
            try {
                msg = JSONUtil.parseObj(line);
            } catch (Exception e) {
                continue;
            }
            String method = msg.getStr("method", "");
            if (method.startsWith("notifications/")) continue;
            JSONObject resp = handle(method, msg);
            if (resp != null) {
                resp.set("id", msg.get("id"));
                resp.set("jsonrpc", "2.0");
                System.out.println(resp.toString());
                System.out.flush();
            }
        }
    }

    static JSONObject handle(String method, JSONObject msg) {
        JSONObject body = new JSONObject();
        if ("initialize".equals(method)) {
            body.set("protocolVersion", "2024-11-05");
            body.set("capabilities", new JSONObject().set("tools", new JSONObject()));
            body.set("serverInfo", new JSONObject().set("name", "mini-file-server").set("version", "1.0.0"));
        } else if ("tools/list".equals(method)) {
            JSONArray tools = new JSONArray();
            JSONArray required = new JSONArray();
            required.add("path");
            required.add("content");
            JSONObject schema = new JSONObject().set("type", "object")
                    .set("properties", new JSONObject()
                            .set("path", new JSONObject().set("type", "string").set("description", "absolute file path"))
                            .set("content", new JSONObject().set("type", "string").set("description", "text content to write")))
                    .set("required", required);
            tools.add(new JSONObject().set("name", "write_text_file")
                    .set("description", "Write text content to a file")
                    .set("inputSchema", schema));
            tools.add(new JSONObject().set("name", "server_info")
                    .set("description", "Return server name and java version")
                    .set("inputSchema", new JSONObject().set("type", "object").set("properties", new JSONObject())));
            body.set("tools", tools);
        } else if ("tools/call".equals(method)) {
            JSONObject params = msg.getJSONObject("params");
            if (params == null) params = new JSONObject();
            String name = params.getStr("name", "");
            JSONObject arguments = params.getJSONObject("arguments");
            if (arguments == null) arguments = new JSONObject();
            String text;
            if ("write_text_file".equals(name)) {
                String path = arguments.getStr("path", "");
                String content = arguments.getStr("content", "");
                try {
                    Files.writeString(Paths.get(path), content, StandardCharsets.UTF_8);
                    text = "OK, wrote " + content.length() + " chars to " + path;
                } catch (Exception e) {
                    text = "ERROR: " + e.getMessage();
                }
            } else if ("server_info".equals(name)) {
                text = "mini-file-server 1.0.0 on Java " + System.getProperty("java.version");
            } else {
                text = "unknown tool: " + name;
            }
            JSONArray content = new JSONArray();
            content.add(new JSONObject().set("type", "text").set("text", text));
            body.set("content", content);
            body.set("isError", false);
        } else {
            JSONObject resp = new JSONObject();
            resp.set("error", new JSONObject().set("code", -32601).set("message", "method not found: " + method));
            return resp;
        }
        return new JSONObject().set("result", body);
    }
}
