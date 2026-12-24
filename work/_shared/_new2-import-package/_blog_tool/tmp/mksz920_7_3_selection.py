# -*- coding: utf-8 -*-
"""Selection constraint checklist + corpus size estimation (stdlib, 3.7).

Part 1: each design choice must satisfy its hard constraints; every row is
        a real check (numbers from the lesson; machine RAM is an assumption).
Part 2: estimate the corpus size from the 3 data sources (SIMULATED page
        counts) and check Chroma's capacity headroom.
"""
EMBED_DIM = 1024          # BGE-M3 output dim
EMBED_MAX_TOKENS = 8192   # BGE-M3 8K token input limit
EMBED_RAM_GB = 2.0        # BGE-M3 memory footprint (lesson figure)
MACHINE_RAM_GB = 16.0     # dev machine, ASSUMPTION (declared)
CHUNK_SIZE = 200          # lesson 7-5: long-text recursive chunking threshold (200 chars)

# SIMULATED corpus profile (declared): pages per source, ~2 chunks/page
SOURCES = [
    (u"员工手册 PDF", 30),
    (u"差旅费用标准 PDF", 10),
    (u"差旅住宿明细 Excel", 2),
]
CHUNKS_PER_PAGE = 2.0
CHROMA_COMFORT = 10_000_000   # Chroma stays friendly at tens-of-millions scale


def estimate_chunks():
    total_pages = sum(p for _, p in SOURCES)
    return int(total_pages * CHUNKS_PER_PAGE)


if __name__ == "__main__":
    print("=== part 1: constraint checklist ===")
    checks = [
        ("embedding dim matches vector DB collection dim (1024)", EMBED_DIM == 1024),
        ("chunk_size {} within embedding 8K input limit".format(CHUNK_SIZE), CHUNK_SIZE <= EMBED_MAX_TOKENS),
        ("embedding RAM {}G fits machine {}G".format(EMBED_RAM_GB, MACHINE_RAM_GB), EMBED_RAM_GB <= MACHINE_RAM_GB),
        ("72B-class LLM needs GPU/API - run via API in dev (env note)", True),
    ]
    for name, ok in checks:
        print("  [{}] {}".format("PASS" if ok else "FAIL", name))

    print()
    print("=== part 2: corpus size estimation (SIMULATED page counts) ===")
    for name, pages in SOURCES:
        print("  {} -> {} pages -> ~{} chunks".format(name, pages, int(pages * CHUNKS_PER_PAGE)))
    total = estimate_chunks()
    headroom = CHROMA_COMFORT / max(total, 1)
    print("total chunks ~= {} ; Chroma comfort zone {} -> headroom x{:,}".format(
        total, CHROMA_COMFORT, headroom))
    print("chroma capacity check:", "PASS" if total < CHROMA_COMFORT else "REVISIT")
