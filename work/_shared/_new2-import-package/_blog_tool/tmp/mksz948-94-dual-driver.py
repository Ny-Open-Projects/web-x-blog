# -*- coding: utf-8 -*-
# Lesson 9-4 verification: one mcpServers config declaring TWO servers
# (official filesystem + official memory) -> both discovered via stdio JSON-RPC, combined tool count.
import sys, io, json, subprocess, threading, time

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

NPM = "npm_config_registry=https://registry.npmmirror.com npx -y "

SERVERS = {
    "filesystem": {
        "cmd": ["docker", "run", "--rm", "-i", "--name", "mksz948-94-mcpfs",
                "-v", "D:/ai/video2text/_blog_tool/tmp/mksz948-91-mcp:/workspace",
                "node:20-alpine", "sh", "-c", NPM + "@modelcontextprotocol/server-filesystem /workspace"],
        "id": 0
    },
    "memory": {
        "cmd": ["docker", "run", "--rm", "-i", "--name", "mksz948-94-mcpmem",
                "node:20-alpine", "sh", "-c", NPM + "@modelcontextprotocol/server-memory"],
        "id": 0
    }
}

def spawn(name, conf):
    proc = subprocess.Popen(conf["cmd"], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.DEVNULL, shell=False, bufsize=0)
    lines = []
    threading.Thread(target=lambda: [lines.append(l.decode('utf-8').strip())
                                     for l in proc.stdout if l.decode('utf-8').strip()], daemon=True).start()
    return proc, lines

def wait_for(lines, rid, timeout=120):
    deadline = time.time() + timeout
    while time.time() < deadline:
        for ln in list(lines):
            try:
                msg = json.loads(ln)
            except Exception:
                continue
            if msg.get("id") == rid:
                return msg
        time.sleep(0.2)
    return None

def talk(name, proc, lines, next_id):
    def send(obj):
        proc.stdin.write((json.dumps(obj, ensure_ascii=False) + "\n").encode('utf-8'))
        proc.stdin.flush()

    send({"jsonrpc": "2.0", "id": next_id[0], "method": "initialize",
          "params": {"protocolVersion": "2024-11-05", "capabilities": {},
                     "clientInfo": {"name": "mksz948-94", "version": "1.0"}}})
    init = wait_for(lines, next_id[0])
    next_id[0] += 1
    server = init["result"]["serverInfo"]["name"]
    send({"jsonrpc": "2.0", "method": "notifications/initialized"})
    send({"jsonrpc": "2.0", "id": next_id[0], "method": "tools/list"})
    tools = wait_for(lines, next_id[0])
    next_id[0] += 1
    names = [t["name"] for t in tools["result"]["tools"]]
    print("== server '%s' (%s) ==" % (name, server))
    print("tool count:", len(names))
    print("tools:", names)
    return names

time.sleep(8)  # allow npx startup

fs_proc, fs_lines = spawn("filesystem", SERVERS["filesystem"])
mem_proc, mem_lines = spawn("memory", SERVERS["memory"])

nid = [1]
fs_tools = talk("filesystem", fs_proc, fs_lines, nid)
mem_tools = talk("memory", mem_proc, mem_lines, nid)

print("== combined capability ==")
print("total tools from ONE config:", len(fs_tools) + len(mem_tools))

fs_proc.kill()
mem_proc.kill()
print("DONE")
