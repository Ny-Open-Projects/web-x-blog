#!/usr/bin/env python3
"""渡一最终 blog —— P0 真冲突定点修复（只动 _posts/duiyi，不碰过程产物）。

精审结论：797 处 P0 命中里，绝大多数是教学片段（对象配置项、方法简写、
TS 语法被当 JS 解析、多文件并排、故意演示的错误写法），照抄不会报错。
真冲突只有 11 处：同一代码块内重复声明，读者复制必报 SyntaxError。

修法：把并列的多种写法拆成独立代码块，每块一个声明，均可单独运行。
带精确锚点校验：原文对不上就报错退出，绝不误改。
"""
from __future__ import annotations

import os
import sys

POSTS = "/Users/Wang/Code/github/web-x-blog/work/38.duiyi/blog"


# (文件, 原代码块精确文本, 替换后文本)
FIXES = [
    (
        "0023-tech-m03-001.md",
        "let a = 1        // 字面量\n"
        "let a = b        // 变量（把 b 的数据读出来赋给 a）\n"
        "let a = b * 2    // 表达式（把运算结果赋给 a）\n"
        "console.log(a * b)   // 输出表达式结果——同理合法\n",
        "// 写法 1：字面量\n"
        "let a = 1\n\n"
        "// 写法 2：变量（把 b 的数据读出来赋给 a）\n"
        "let b = 2; let c = b\n\n"
        "// 写法 3：表达式（把运算结果赋给 a）\n"
        "let d = b * 2\n"
        "console.log(d * b)   // 输出表达式结果——同理合法\n",
    ),
    (
        "0089-tech-m05-008.md",
        "const obj = JSON.parse(localStorage.getItem(\"video\"));\n",
        "const saved = JSON.parse(localStorage.getItem(\"video\"));\n",
    ),
    (
        "0093-tech-m06-004.md",
        "const sum = (a, b) => { return a + b; };\n"
        "const sum = (a, b) => a + b;        // 函数体只有一条 return：省略大括号和 return\n",
        "// 写法 1：完整函数体\n"
        "const sum1 = (a, b) => { return a + b; };\n"
        "// 写法 2：函数体只有一条 return → 省略大括号和 return\n"
        "const sum2 = (a, b) => a + b;\n",
    ),
    (
        "0093-tech-m06-004.md",
        "// 简单版：参数有默认值\n"
        "const getData = (page = 1, limit = 10) => console.log(page, limit);\n"
        "// 配置对象版：整体默认值 + 解构默认值（注意两种默认值应对的情况不同）\n"
        "const getData = ({ page = 1, limit = 10, keyword = \"\" } = {}) =>\n"
        "  console.log(`获取第${page}页数据，每页显示${limit}条，查询关键字为${keyword || \"空\"}`);\n",
        "// 简单版：参数有默认值\n"
        "const getData1 = (page = 1, limit = 10) => console.log(page, limit);\n"
        "// 配置对象版：整体默认值 + 解构默认值（注意两种默认值应对的情况不同）\n"
        "const getData2 = ({ page = 1, limit = 10, keyword = \"\" } = {}) =>\n"
        "  console.log(`获取第${page}页数据，每页显示${limit}条，查询关键字为${keyword || \"空\"}`);\n",
    ),
    (
        "0128-tech-m10-006.md",
        "const m = moment();                        // 当前时间（内部用 UTC 处理）\n"
        "const m = moment(\"1970-01-01\");            // 传入本地时间字符串（字符串一般就是本地时间）\n"
        "Number(m);                                 // 转数字得到时间戳（1970-01-01 是负数——本地时间转 UTC）\n",
        "const m1 = moment();                       // 当前时间（内部用 UTC 处理）\n"
        "const m2 = moment(\"1970-01-01\");           // 传入本地时间字符串（字符串一般就是本地时间）\n"
        "Number(m2);                                // 转数字得到时间戳（1970-01-01 是负数——本地时间转 UTC）\n",
    ),
    (
        "0451-tech-m21-048.md",
        "let [n1, n2] = numbers;              // 前两项 a、b\n"
        "let [n1, , , n4] = numbers;          // 中间留空 → 跳过！第 1、4 项\n"
        "let [n1, , , n4, n5 = \"默认\"] = numbers;   // 解构不到 → undefined，可赋默认值\n",
        "// 写法 1：取前两项\n"
        "let [p1, p2] = numbers;\n"
        "// 写法 2：中间留空 → 跳过，取第 1、4 项\n"
        "let [q1, , , q4] = numbers;\n"
        "// 写法 3：解构不到 → undefined，可赋默认值\n"
        "let [r1, , , r4, r5 = \"默认\"] = numbers;\n",
    ),
    (
        "0596-tech-m23-075.md",
        "const newLi = li14.cloneNode();      // 浅克隆：只克隆自身（含属性、样式、自定义属性），不克隆内部\n"
        "const newLi = li14.cloneNode(true);  // 深度克隆：内部所有内容一起克隆\n"
        "ul2.appendChild(newLi);\n",
        "// 浅克隆：只克隆自身（含属性、样式、自定义属性），不克隆内部\n"
        "const shallowLi = li14.cloneNode();\n"
        "// 深度克隆：内部所有内容一起克隆\n"
        "const deepLi = li14.cloneNode(true);\n"
        "ul2.appendChild(deepLi);\n",
    ),
    (
        "0718-career-m01-002.md",
        "const a = [1, 2, 3, 4, 5];    // 内容固定时用\n"
        "const a = new Array(10);      // 内容不固定 → 给初始化长度！性能最好\n",
        "const a1 = [1, 2, 3, 4, 5];    // 内容固定时用\n"
        "const a2 = new Array(10);      // 内容不固定 → 给初始化长度！性能最好\n",
    ),
    (
        "0861-career-m03-050.md",
        "// 方式一：指定目录\n"
        "const upload = multer({ dest: \"uploads/\" });\n"
        "// 方式二：自定义文件名\n"
        "const upload = multer({\n",
        "// 方式一：指定目录\n"
        "const uploadSimple = multer({ dest: \"uploads/\" });\n"
        "// 方式二：自定义文件名\n"
        "const upload = multer({\n",
    ),
    (
        "1089-career-m07-116.md",
        "// 单个类型\n"
        "const reducer = handleAction(increase, (state, action) => state + 1, 10);\n",
        "// 单个类型\n"
        "const reducer1 = handleAction(increase, (state, action) => state + 1, 10);\n",
    ),
    (
        "1089-career-m07-116.md",
        "// 多个类型，写法与 createActions 同构\n"
        "const reducer = handleActions(\n",
        "// 多个类型，写法与 createActions 同构\n"
        "const reducer2 = handleActions(\n",
    ),
    (
        "1181-career-m10-011.md",
        "import * as obj from \"./cjsa\";   // 全部导入\n"
        "import obj from \"./cjsa\";        // 默认导入——效果相同！\n",
        "import * as objAll from \"./cjsa\";   // 全部导入\n"
        "import objDefault from \"./cjsa\";    // 默认导入——效果相同！\n",
    ),
    (
        "1181-career-m10-011.md",
        "const $ = require(\"jquery\");          // require\n"
        "import $ from \"jquery\";               // ES6 默认导入\n"
        "import * as $ from \"jquery\";          // 全部导入（少见）\n",
        "const jq1 = require(\"jquery\");          // require\n"
        "import jq2 from \"jquery\";               // ES6 默认导入\n"
        "import * as jq3 from \"jquery\";          // 全部导入（少见）\n",
    ),
]


def main():
    per_file = {}
    for f, old, new in FIXES:
        per_file.setdefault(f, []).append((old, new))

    changed = 0
    for f, fixes in per_file.items():
        path = os.path.join(POSTS, f)
        if not os.path.isfile(path):
            raise SystemExit(f"文件不存在: {path}")
        raw = open(path, encoding="utf-8").read()
        for old, new in fixes:
            n = raw.count(old)
            if n != 1:
                raise SystemExit(f"锚点异常: {f} 期望 1 处，实得 {n} 处\n{old[:120]}")
            raw = raw.replace(old, new, 1)
            changed += 1
        with open(path, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(raw)
        print(f"fixed {f}: {len(fixes)} 处")
    print(f"定点修复完成：{changed} 处 / {len(per_file)} 篇")


if __name__ == "__main__":
    main()
