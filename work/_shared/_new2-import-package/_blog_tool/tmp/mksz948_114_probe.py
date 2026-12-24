# -*- coding: utf-8 -*-
"""Lesson 11-4 probe: real docker version/ps/images/info outputs. ASCII-safe report."""
import io, subprocess

OUT = r"D:\ai\video2text\_blog_tool\tmp\mksz948-114-probe-out.txt"
lines = []

def run(args, label):
    p = subprocess.run(args, capture_output=True)
    out = (p.stdout.decode("utf-8", "replace") + p.stderr.decode("utf-8", "replace")).strip()
    lines.append("== %s (exit=%d) ==" % (label, p.returncode))
    lines.append(out[:1200])
    lines.append("")

run(["docker", "--version"], "docker --version")
run(["docker", "compose", "version"], "docker compose version")
run(["docker", "ps", "--format", "{{.Names}} | {{.Status}}"], "docker ps")
run(["docker", "images", "--format", "{{.Repository}}:{{.Tag}} ({{.Size}})"], "docker images (first 12)")
run(["docker", "info", "--format", "ServerVersion={{.ServerVersion}} Driver={{.Driver}} Cgroup={{.CgroupDriver}}"],
    "docker info key fields")

with io.open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))
print("probe done")
