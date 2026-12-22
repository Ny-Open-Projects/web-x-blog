---
title: "[Q6273] XXE 与实体扩展：Python XML 栈的实体解析现状与防线"
date: 2026-11-25
categories: [PythonWeb后端]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6273 · XXE 与实体扩展：Python XML 栈的实体解析现状与防线

> 难度：★★★★☆（P6） | 标签：XML、XXE、实体扩展、billion laughs、defusedxml

基线：CPython 3.12.2，纯标准库（`xml.etree.ElementTree`/`xml.dom.minidom`）；实测内部实体的展开与放大比、外部 DTD 的不抓取行为，以及「拒收 DOCTYPE」的最小防线。

**问**：老服务用 `xml.etree.ElementTree` 解析上游推送的 XML 单据。安全评审把「XXE(XML External Entity)」列为必整改项，团队查了 Python 文档反而更困惑：Python 标准库到底会不会去抓外部实体？内部实体（billion laughs 那种嵌套放大）呢，看起来 `&a;&a;&a;` 确实被展开了？如果标准库行为各版本不一样，验收标准是什么？「实体放大」和「外部实体读取」是两个不同的攻击面吗？

**答**：

- **结论**：XXE 是**两个独立攻击面**：① **外部实体读取**（SSRF 型）：DOCTYPE 里声明 `<!ENTITY x SYSTEM "file:///etc/passwd">`，解析器去取该 URI，CPython 的 `ElementTree`/`minidom` 默认**不抓取外部实体**（expat 不注册外部实体处理器时直接不处理），历史上 `xml.sax` 是主要风险面；但这属于「实现默认值」而非协议保证，跨解析器不能想当然。② **内部实体放大**（DoS 型，billion laughs）：DOCTYPE 里层层嵌套自引用实体，`&a;` 展开后体积指数放大，**标准库会展开内部实体**，expat 2.4+ 的 reparse deferral 缓解了「解析即 OOM」，但应用真正读取完整文本时放大照样发生。防御的正解不是「赌解析器默认值」，而是在应用层做两条硬规则：**拒收带 DOCTYPE 的文档**（内部业务 XML 不需要 DTD，直接 4xx），需要 DTD 时用 `defusedxml` 并显式禁用实体。
- **取舍**：防线分档：第一档（推荐）入口前置检查，读前几 KB 扫 `<!DOCTYPE`/`<!ENTITY`，命中即拒，标准库就能落地，无第三方依赖；第二档 `defusedxml`（第三方）替换所有解析入口，禁实体/禁 DTD/限制深度，适合「必须支持带 DTD 的历史单据」的场景；第三档是解析器参数调优（sax 的 `feature_external_ges=False` 等），只挡外部实体不挡内部放大，单独用不完整。体积闸（请求体上限）与解析超时是配套，它们不替代实体防御但决定事故半径。另外 JSON/Protobuf 化是釜底抽薪：新接口不再收 XML 就没有这一类攻击面。
- **实战**：整改落地：上游单据实为「固定模板的精简 XML」，方案定为入口拒收 DOCTYPE + 请求体 1MB 上限 + 解析移入线程池带 5s 超时；安全复扫通过。过渡期兼容：一个下游仍发带 DTD 的历史单据，用 `defusedxml.ElementTree` 单点替换并锁版本，写明「仅该入口豁免、其余入口仍拒 DOCTYPE」。演练：用嵌套实体样本验证拒收生效，用外部实体样本确认标准库默认不抓取、但防线不依赖这一点。

下面实测：内部实体展开与放大比、外部实体不抓取的默认行为、以及入口拒收 DOCTYPE 的最小防线。

```python
# XXE 两个攻击面: 内部实体放大(会展开) / 外部实体(默认不抓取), 防线是拒收 DOCTYPE
import xml.etree.ElementTree as ET
import xml.dom.minidom as minidom

# 1) 内部实体: 标准库会展开, 观察放大比
nested = """<?xml version="1.0"?>
<!DOCTYPE r [
<!ENTITY a "AAAAAAAAAA">
<!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">
<!ENTITY c "&b;&b;&b;&b;&b;&b;&b;&b;&b;&b;">
]>
<r>&c;</r>"""

root = ET.fromstring(nested)
print("[1] ET 解析文本长度:", len(root.text), "| 源声明体约 40 字节")
assert len(root.text) == 1000          # 10^3 放大, 层层嵌套即 billion laughs

d = minidom.parseString(nested)
print("[2] minidom 同样展开:", len(d.documentElement.firstChild.nodeValue))
assert len(d.documentElement.firstChild.nodeValue) == 1000

# 2) 外部实体: 标准库默认不抓取(不发起请求), 但这不是协议保证
external = """<?xml version="1.0"?>
<!DOCTYPE r SYSTEM "http://attacker.invalid/evil.dtd">
<r>plain</r>"""
root2 = ET.fromstring(external)        # 没有异常也没有请求
print("[3] 外部 DTD 声明:", "不抓取, 正常解析 ->", root2.text)
assert root2.text == "plain"

# 3) 最小防线: 入口拒收 DOCTYPE/ENTITY (业务 XML 不需要 DTD)
def parse_untrusted(data: bytes):
    head = data[:4096].lower()
    if b"<!doctype" in head or b"<!entity" in head:
        raise ValueError("拒绝带 DOCTYPE/ENTITY 的文档")
    return ET.fromstring(data)

for payload, label in ((nested, "内部实体样本"), (external, "外部实体样本")):
    try:
        parse_untrusted(payload.encode())
        raise AssertionError(f"{label} 本应被拒收")
    except ValueError as exc:
        print("[4] 拒收", label, "->", exc)

# 4) 正常业务 XML 畅通
ok_doc = b"<?xml version='1.0'?><order><id>O1</id></order>"
print("[5] 正常单据:", ET.tostring(parse_untrusted(ok_doc)).decode())
assert parse_untrusted(ok_doc).findtext("id") == "O1"

# 5) 配套闸: 体积上限 + (生产) defusedxml 替换入口
print("[6] 生产建议: defusedxml 禁实体; sax 显式 feature_external_ges=False")
print("[7] 结论: 攻击面有二(外部读取/内部放大); 硬防线是拒收 DOCTYPE, 不赌解析器默认值")
```

**追问**：1) expat 2.4+ 的 reparse deferral 缓解了什么、没缓解什么？它让解析器在「嵌套实体未展开状态下」继续解析（延迟展开），所以**解析阶段**不再因 billion laughs 立即吃满内存；但当应用读取完整节点文本时，展开仍会发生（10^9 字符照样 OOM），且时间放大依然存在。所以它是深度防御的一层，不是防线本身；「拒收 DOCTYPE」才是应用层的确定性行为。

2) `xml.sax` 为什么是历史风险面？怎么关掉外部实体？ sax 的 expat 驱动历史上支持外部实体处理器，`feature_external_ges`（外部通用实体）默认开启，未禁用时声明的 `SYSTEM` 实体会被读取，这是经典 Python XXE 案例。防御：`parser.setFeature(xml.sax.handler.feature_external_ges, False)`，或直接 `defusedxml.sax.parse`。教训是「攻击面按解析器+配置逐个审计」，团队里不能默认「用了 Python 就安全」。

## 背诵要点

- XXE 两个独立攻击面：外部实体读取（SSRF 型，标准库默认不抓取但 sax 历史可抓）与内部实体放大（billion laughs，标准库会展开）。
- 硬防线：入口拒收 DOCTYPE/ENTITY(前 4KB 扫描 + 4xx)，配套体积上限与解析超时；必须支持 DTD 时用 `defusedxml` 单点替换。
- expat 2.4+ reparse deferral 只缓解解析期内存放大，读取文本时放大仍发生，不赌解析器默认值。

## 复盘追问

- 「Python 标准库不会抓外部实体」能当安全结论写进文档吗？（不能：那是当前实现默认值，随解析器/版本/配置变化；防线必须独立于该行为）
- 内部实体放大与外部实体读取的处置优先级怎么排？（内部放大是确定性 DoS 且标准库必然展开，先拒 DOCTYPE 挡放大；外部读取再按解析器清单逐个关）
