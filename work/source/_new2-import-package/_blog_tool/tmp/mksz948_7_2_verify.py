# -*- coding: utf-8 -*-
"""Lesson 7-2 e2e test (RESP edition): redis-stack as a vector-capable Redis.
Speaks the RESP protocol directly over the mapped port, avoiding all
redis-cli quoting issues for binary vector params.
1. run one-off container mksz948-redis-stack (port 26379, requirepass).
2. MODULE LIST proves RediSearch is loaded; AUTH proves requirepass.
3. FT.CREATE a HNSW vector index; FT.INFO it.
4. HSET a binary float32 vector; FT.SEARCH KNN returns the doc with
   distance 0.0 (self-match)."""
import socket, sys, io, time

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

REDIS_RUN = "mksz948-redis-stack"
REDIS_PORT = 26379


class Resp:
    def __init__(self, host="127.0.0.1", port=REDIS_PORT):
        self.sock = socket.create_connection((host, port), timeout=10)
        self.f = self.sock.makefile("rb")

    def cmd(self, *args):
        out = b"*%d\r\n" % len(args)
        for a in args:
            if isinstance(a, str):
                a = a.encode("utf-8")
            out += b"$%d\r\n%s\r\n" % (len(a), a)
        self.sock.sendall(out)
        return self._read()

    def _read(self):
        line = self.f.readline().rstrip(b"\r\n")
        t, rest = line[:1], line[1:]
        if t == b"+":
            return rest.decode("utf-8", "replace")
        if t == b"-":
            raise RuntimeError("redis error: " + rest.decode("utf-8", "replace"))
        if t == b":":
            return int(rest)
        if t == b"$":
            n = int(rest)
            if n == -1:
                return None
            return self.f.read(n + 2)[:-2]
        if t == b"*":
            n = int(rest)
            return [self._read() for _ in range(n)]
        raise RuntimeError("unknown reply type " + repr(line))

    def close(self):
        self.f.close()
        self.sock.close()


def float32(v):
    import struct
    return struct.pack("<%df" % len(v), *v)


sh_clean = "docker rm -f " + REDIS_RUN
import subprocess
subprocess.run(["docker", "rm", "-f", REDIS_RUN], capture_output=True)
subprocess.run(["docker", "run", "-d", "--name", REDIS_RUN,
                "-p", "%d:6379" % REDIS_PORT,
                "-e", "REDIS_ARGS=--requirepass 123456",
                "redis/redis-stack:latest"], capture_output=True)
time.sleep(5)

r = Resp()
try:
    auth = r.cmd("AUTH", "123456")
    print("[2] AUTH:", auth)

    mods = r.cmd("MODULE", "LIST")
    names = []
    for m in mods:
        d = dict(zip(m[::2], m[1::2]))
        names.append(d[b"name"].decode())
    print("[1] modules:", names)
    assert "search" in [n.lower() for n in names], "RediSearch missing"

    out = r.cmd("FT.CREATE", "mksz948:demo", "ON", "HASH", "PREFIX", "1",
                "mksz948:demo:", "SCHEMA", "vec", "VECTOR", "HNSW", "6",
                "TYPE", "FLOAT32", "DIM", "4", "DISTANCE_METRIC", "COSINE")
    print("[3] FT.CREATE:", out)

    info = r.cmd("FT.INFO", "mksz948:demo")
    flat = [x.decode("utf-8", "replace") if isinstance(x, bytes) else x
            for x in info]
    print("[4] FT.INFO: index_name=%s dim=%s metric=%s" % (
        flat[flat.index("index_name") + 1],
        flat[flat.index("dim") + 1] if "dim" in flat else "?",
        flat[flat.index("distance_metric") + 1] if "distance_metric" in flat else "?"))

    vec = float32([0.1, 0.2, 0.3, 0.4])
    out = r.cmd("HSET", "mksz948:demo:doc1", "vec", vec, "title", "示例文档")
    print("[5] HSET:", out)

    res = r.cmd("FT.SEARCH", "mksz948:demo", "*=>[KNN 2 @vec $q AS score]",
                "PARAMS", "2", "q", vec, "SORTBY", "score", "LIMIT", "0", "5",
                "DIALECT", "2")
    total = res[0]
    first_doc = res[1]
    print("[6] FT.SEARCH KNN: total=%s | doc key=%s" % (total, first_doc))
    score = res[2][res[2].index(b"score") + 1].decode("utf-8", "replace")
    print("[6] distance score=%s (self-match, expect ~0)" % score)
    assert total == b"1" or total == 1
    assert b"doc1" in first_doc
    print("PASS")

finally:
    r.close()
    subprocess.run(["docker", "rm", "-f", REDIS_RUN], capture_output=True)
    print("redis-stack container removed. ALL DONE")
