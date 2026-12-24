# -*- coding: utf-8 -*-
"""Lesson 11-3 probe: real java/javac/JAVA_HOME outputs from temurin:21 container,
plus dpkg check for installed JDKs. ASCII-safe report."""
import io, subprocess, sys

OUT = r"D:\ai\video2text\_blog_tool\tmp\mksz948-113-probe-out.txt"
lines = []

def run(args, label):
    p = subprocess.run(args, capture_output=True)
    out = (p.stdout.decode("utf-8", "replace") + p.stderr.decode("utf-8", "replace")).strip()
    lines.append("== %s (exit=%d) ==" % (label, p.returncode))
    lines.append(out)
    lines.append("")

run(["docker", "run", "--rm", "eclipse-temurin:21", "java", "-version"], "java -version")
run(["docker", "run", "--rm", "eclipse-temurin:21", "javac", "-version"], "javac -version")
run(["docker", "run", "--rm", "eclipse-temurin:21", "sh", "-c",
     "echo JAVA_HOME=$JAVA_HOME; which java"], "JAVA_HOME and java path")
run(["docker", "run", "--rm", "eclipse-temurin:21", "sh", "-c",
     "dpkg -l | grep -i jdk | head -5"], "check installed jdk packages (dpkg)")
run(["docker", "run", "--rm", "eclipse-temurin:21", "sh", "-c",
     "update-alternatives --list java 2>/dev/null || ls /usr/lib/jvm"], "jvm dir listing")

with io.open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))
print("probe done")
