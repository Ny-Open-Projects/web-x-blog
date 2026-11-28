# -*- coding: utf-8 -*-
# MCP SSE-transport client driver for lesson 9-3 verification.
# GET /sse -> read "endpoint" event -> POST JSON-RPC to it -> read "message" events back.
import sys, io, json, threading, time, urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

BASE = "http://127.0.0.1:26095"

messages = []          # collected JSON-RPC responses from the SSE stream
endpoint_holder = {}

def sse_reader():
    req = urllib.request.Request(BASE + "/sse")
    resp = urllib.request.urlopen(req, timeout=120)
    event = None
    for raw in resp:
        line = raw.decode('utf-8').rstrip('\n')
        if line.startswith('event: '):
            event = line[len('event: '):]
        elif line.startswith('data: '):
            data = line[len('data: '):]
            if event == 'endpoint':
                endpoint_holder['uri'] = data
                print("received endpoint event ->", data, flush=True)
            elif event == 'message':
                messages.append(json.loads(data))
        elif line == '':
            event = None

threading.Thread(target=sse_reader, daemon=True).start()

# wait for the endpoint event
deadline = time.time() + 30
while 'uri' not in endpoint_holder and time.time() < deadline:
    time.sleep(0.2)

def post(msg):
    body = json.dumps(msg, ensure_ascii=False).encode('utf-8')
    req = urllib.request.Request(BASE + endpoint_holder['uri'], data=body,
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=30) as resp:
        print("POST", msg.get('method'), "-> HTTP", resp.status, flush=True)

def wait_response(rid, timeout=30):
    deadline = time.time() + timeout
    while time.time() < deadline:
        for m in list(messages):
            if m.get('id') == rid:
                return m
        time.sleep(0.2)
    return None

time.sleep(0.5)

post({"jsonrpc": "2.0", "id": 1, "method": "initialize",
      "params": {"protocolVersion": "2024-11-05", "capabilities": {},
                 "clientInfo": {"name": "mksz948-93-client", "version": "1.0"}}})
init = wait_response(1)
print("== initialize response (via SSE message event) ==")
print(json.dumps(init, ensure_ascii=False, indent=1)[:600])

post({"jsonrpc": "2.0", "method": "notifications/initialized"})

post({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
tools = wait_response(2)
names = [t['name'] for t in tools['result']['tools']]
print("== tools/list ==", names)

post({"jsonrpc": "2.0", "id": 3, "method": "tools/call",
      "params": {"name": "get_current_time", "arguments": {}}})
t1 = wait_response(3)
print("== tools/call get_current_time ==")
print(t1['result']['content'][0]['text'])

post({"jsonrpc": "2.0", "id": 4, "method": "tools/call",
      "params": {"name": "add_numbers", "arguments": {"a": 40, "b": 2}}})
t2 = wait_response(4)
print("== tools/call add_numbers(40, 2) ==")
print(t2['result']['content'][0]['text'])

print("DONE")
