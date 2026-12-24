# -*- coding: utf-8 -*-
"""Inspect spring-ai-autoconfigure-model-openai 1.0.0 jar metadata:
does spring.ai.openai.api-key carry a default value?"""
import zipfile, sys, io, json
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

M2 = "D:/ai/video2text/_blog_tool/tmp/mksz948_m2repo/repository"
JAR = M2 + "/org/springframework/ai/spring-ai-autoconfigure-model-openai/1.0.0/spring-ai-autoconfigure-model-openai-1.0.0.jar"

z = zipfile.ZipFile(JAR)
names = z.namelist()
meta = None
for n in names:
    if n.endswith("spring-configuration-metadata.json"):
        meta = json.loads(z.read(n).decode("utf-8"))
        break

if meta is None:
    print("no metadata json found; entries with 'openai':")
    for n in names:
        if "openai" in n.lower():
            print(" ", n)
    sys.exit(0)

for p in meta.get("properties", []):
    if p.get("name", "").startswith("spring.ai.openai"):
        print(p.get("name"), "| type:", p.get("type"),
              "| default:", p.get("defaultValue"),
              "| desc:", (p.get("description") or "")[:60])
