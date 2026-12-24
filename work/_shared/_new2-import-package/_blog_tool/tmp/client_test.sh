#!/bin/sh
echo "== case 1: client requests server IP 172.30.0.10 (same subnet) =="
wget -T 3 -qO- http://172.30.0.10:8080 || echo "[FAIL] unreachable"
echo
echo
echo "== case 2: client requests localhost (= pointing to itself) =="
wget -T 3 -qO- http://localhost:8080 || echo "[FAIL] connection refused - no service on its own localhost"
