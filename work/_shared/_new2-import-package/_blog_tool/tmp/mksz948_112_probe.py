# -*- coding: utf-8 -*-
"""Port connectivity probe: open listener (allowed) vs no listener (refused).
Outputs ASCII-safe report to mksz948-112-probe-out.txt"""
import io, socket, sys

OUT = r"D:\ai\video2text\_blog_tool\tmp\mksz948-112-probe-out.txt"
lines = []

def probe(host, port, timeout=3):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.settimeout(timeout)
    try:
        s.connect((host, port))
        data = s.recv(1024).decode("utf-8", "replace").strip()
        lines.append("connect %s:%d -> OPEN, first bytes: %r" % (host, port, data))
        return
    except ConnectionRefusedError as e:
        lines.append("connect %s:%d -> REFUSED (%s)" % (host, port, e))
    except socket.timeout:
        lines.append("connect %s:%d -> TIMEOUT (filtered, like a blocked port)" % (host, port))
    finally:
        s.close()

probe("127.0.0.1", 29070)
probe("127.0.0.1", 29071)

with io.open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))
print("probe done")
