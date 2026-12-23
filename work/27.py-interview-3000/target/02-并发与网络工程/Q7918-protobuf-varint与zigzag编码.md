---
title: "[Q7918] protobuf-varint与zigzag编码"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7918 · protobuf-varint与zigzag编码

> 难度：★★★★☆（P6） | 标签：protobuf、varint、ZigZag、序列化

**问**：protobuf 的 varint 为什么能省空间？`int32` 字段值为负数时网络上怎么编码，为什么存负数用 `int32` 反而费？

**答**：结论：varint 每 7 位一组，最高位表示是否还有后续，小数值只占 1 字节；字段结构是 tag（`field_number << 3 | wire_type`）加值，wire_type 决定后面是 varint、长度定界还是定长。负数用 `int32` 会被当作 32 位补码（高位全 1），varint 编码固定要 5 字节，比 `int64` 正数还大；所以负数场景应使用 `sint32/sint64`，先做 ZigZag 映射（`-1 → 1`、`1 → 2`）把绝对值小的负数映射成小正整数。
- **取舍**：protobuf 体积小、解析快、schema 演进有编号规则，适合服务间调用；JSON 可读、调试友好，适合对外 API。两者都不适合未压缩的随机大字段（bytes 放不进就别塞）。
- **实战**：手写 varint 解码器是验证 schema 兼容的好方法；解码要限制长度（超过 10 字节直接拒绝）防止恶意输入 CPU 空转。

```python
def encode_varint(n: int) -> bytes:
    assert n >= 0
    out = bytearray()
    while True:
        b = n & 0x7F
        n >>= 7
        if n:
            out.append(b | 0x80)
        else:
            out.append(b)
            return bytes(out)


def decode_varint(buf: bytes, pos: int = 0):
    shift = result = 0
    while True:
        b = buf[pos]
        pos += 1
        result |= (b & 0x7F) << shift
        if not (b & 0x80):
            return result, pos
        shift += 7
        if shift > 63:
            raise ValueError("varint 过长")


def zigzag(n: int) -> int:
    return (n << 1) ^ (n >> 63) if n < 0 else n << 1


print("300 ->", encode_varint(300))
assert encode_varint(300) == b"\xac\x02"
assert decode_varint(b"\xac\x02") == (300, 2)
assert encode_varint(0) == b"\x00"
assert len(encode_varint(2**31 - 1)) == 5

# 字段 1 (wire_type=0 varint) 值 150: tag = (1<<3)|0 = 0x08
tag = (1 << 3) | 0
msg = bytes([tag]) + encode_varint(150)
print("field1=150:", msg.hex())
v, end = decode_varint(msg, 1)
assert (msg[0] >> 3, msg[0] & 7, v, end) == (1, 0, 150, len(msg))

# ZigZag: 负数映射成小正数, -1 只占 1 字节
assert zigzag(-1) == 1 and zigzag(1) == 2 and zigzag(-2) == 3
assert len(encode_varint(zigzag(-1))) == 1
# int32 直接用 32 位补码会占 5 字节
assert len(encode_varint((-1) & 0xFFFFFFFF)) == 5
print("负数用 sint+ZigZag 只占 1 字节; 用 int32 补码要 5 字节")
```

**追问**：1) protobuf 的字段编号为什么从 1 开始且 19000-19999 不能用？(答：tag 里 field_number 占用位宽有限，1-15 是 1 字节 tag 的最优区；19000-19999 是 protobuf 内部保留号) 2) wire_type 有哪几种，unknown field 怎么处理？(答：0 varint、1 64 位、2 长度定界、5 32 位、3/4 已废弃的 group；解析时未知字段按 wire_type 跳过并保留以支持新旧版本混跑)

## 背诵要点

- varint：7 位一组 + 续位标志；小值 1 字节；tag = field_number<<3 | wire_type。
- 负数用 int32 补码要 5 字节；加 sint32 + ZigZag 映射（-1→1）才省。
- 解码要限长（≤10 字节防 DoS）；字段号从小号开始更省 tag 字节。

## 复盘追问

- 为什么把 protobuf 里一个可能为负的整数字段从 `int32` 改成 `sint32` 后，消息大小明显下降？（提示：int32 负数补码 5 字节；sint 先 ZigZag 成小正整数占 1 字节）
- 手写解码器遇到 11 个 0xFF 开头的字节会怎样？怎么防？（提示：shift 越界继续读导致死循环或异常；设最大 10 字节直接拒绝）
