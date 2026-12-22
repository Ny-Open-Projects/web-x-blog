#!/usr/bin/env node
// 用 hexo 自带的 front-matter 解析器逐张校验，保证进站前和 hexo 看到的一致。
//   node ai/scripts/py27/fm_check.js [目录]   默认 target/27-python-interview；也可指向 _posts/py-interview-3000
// 退出码：0 全部通过；1 有失败。
const fs = require("fs");
const path = require("path");

const ROOT = "/Users/Wang/Code/github/web-x-blog";
const fm = require(path.join(ROOT, "work/blog/node_modules/hexo-front-matter"));
const target = process.argv[2] || path.join(ROOT, "work/27.py-interview-3000/target");

// 课程目录（含 0X-… 子目录）就收子目录里的卡；否则把给定目录当扁平的文章目录。
const listMd = (dir) =>
  fs.readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => path.join(dir, f));
const subs = fs
  .readdirSync(target, { withFileTypes: true })
  .filter((e) => e.isDirectory() && /^0\d-/.test(e.name));
const files = subs.length ? subs.flatMap((e) => listMd(path.join(target, e.name))) : listMd(target);

const bad = [];
const types = {};
const cats = {};
const tags = {};
for (const f of files) {
  const name = path.basename(f);
  const relf = path.relative(ROOT, f);
  const text = fs.readFileSync(f, "utf8");
  let r;
  try {
    r = fm.parse(text);
  } catch (e) {
    bad.push(`${relf}: 解析失败 ${String(e.reason || e.message).slice(0, 80)}`);
    continue;
  }
  const err = [];
  const body = r._content || "";
  if (typeof r.title !== "string" || !r.title.trim()) err.push("title 不是非空字符串");
  else if (!/^\[(Q\d{1,4}|A\d{3})\] /.test(r.title)) err.push(`title 前缀不是 [编号]：${r.title.slice(0, 30)}`);
  else if (name.split("-")[0] !== r.title.slice(1, r.title.indexOf("]"))) err.push("title 编号与文件名不一致");
  if (!(r.date instanceof Date)) err.push("date 不是日期");
  if (!Array.isArray(r.categories) || r.categories.length !== 1) err.push("categories 不是单元素数组");
  else cats[r.categories[0]] = (cats[r.categories[0]] || 0) + 1;
  if (!Array.isArray(r.tags) || r.tags.length === 0) err.push("tags 不是数组");
  else for (const t of r.tags) tags[t] = (tags[t] || 0) + 1;
  types[r.type] = (types[r.type] || 0) + 1;
  const h3 = body.match(/^### (\S+) · (.*)$/m);
  if (!h3) err.push("正文缺 `### 编号 · 标题` 行");
  else if (`[${h3[1]}] ${h3[2].replace(/`/g, "")}` !== r.title.replace(/`/g, "")) err.push("H3 与 title 不一致");
  if (/\{\{|\{%/.test(text) && r.disableNunjucks !== true) err.push("含 {{ 或 {% 但没有 disableNunjucks");
  // U+FFFD 在讲解码错误的卡里是正文要展示的字符（行内代码或「」里），只查裸露的
  if (text.replace(/`+[^`\n]*`+/g, "").replace(/「\uFFFD」/g, "").includes("\uFFFD")) {
    err.push("含裸露的替换符 U+FFFD（疑似乱码）");
  }
  const fences = (body.match(/^[ \t]*(`{3,}|~{3,})/gm) || []).length;
  if (fences % 2) err.push(`围栏不配平（${fences}）`);
  for (const sec of ["## 背诵要点", "## 复盘追问"]) {
    if (!body.includes(`\n${sec}`)) err.push(`缺「${sec}」`);
  }
  if (err.length) bad.push(`${relf}: ${err.join("；")}`);
}

console.log(`文件 ${files.length}，失败 ${bad.length}`);
console.log("类型", JSON.stringify(types));
console.log("分类", JSON.stringify(cats));
console.log("标签", JSON.stringify(tags));
for (const b of bad.slice(0, 40)) console.log("  " + b);
process.exit(bad.length ? 1 : 0);
