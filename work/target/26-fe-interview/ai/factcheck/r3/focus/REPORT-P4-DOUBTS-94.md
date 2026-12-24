# REPORT-P4-DOUBTS-94：P4 存疑逐条裁决 第九十四批（g171）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g171 共 **3 条**存疑行，对应 **7 张**卡片（首行「EXT 6 张」为合并写法：V3-124、V3-126、V3-127、V3-128、V3-158、V3-263）；组文件 `groups/g171.txt` 共 45 张卡。
- 逐条读卡裁决：**修复 1 张**（V3-263）；**不改 6 张**（V3-124、V3-126、V3-127、V3-128、V3-158，以及题面级条目）。
- 本批存疑主线是「宿主依赖离线不可用」，实读后确认这 6 张卡的**代码逻辑本身无误**，不因跑不起来而改题面；但在 V3-263 内发现一处**防护本身失效**的确定缺陷（详见下），予以修复。

## 2. 修复清单（1 张）

| 卡片 | 修复点 |
|---|---|
| V3-263 | 序列化防注入的转义表写的是 `{ '<': '\\u003C', '>': '\\u3E', '&': '\\u26' }` —— `\\u3E` 与 `\\u26` 是**残缺的 Unicode 转义**（`\uXXXX` 必须是 4 位十六进制）。实测：`serialize({a:'<b>&c'})` 得到 `{"a":"\u003Cb\u3E\u26c"}`，`JSON.parse` 直接抛 `Bad Unicode escape in JSON at position 17`。也就是说这道「防注入」防线**把数据弄坏了**：SSR 侧序列化出的状态客户端根本解析不了，且 `&` 未被真正转义（`\u26` 只覆盖了 2 位，后面的字符被吞进转义序列）。改为完整 4 位转义 `\u003C` / `\u003E` / `\u0026`，并在注释中写明为何必须补全（残缺转义会让 JSON.parse 直接抛错） |

## 3. 不改清单（6 张）

| 卡片 | 裁决 |
|---|---|
| V3-124 | 存疑点为「vite、@vue/devtools-api、vitest、@playwright/test、vue-i18n、isomorphic-dompurify 离线不可用；断言全部源码核对（unplugin 三件套配置…）」。实读确认：卡内是标准的 unplugin 三件套配置（`unplugin-auto-import/vite` + `dts`/`eslintrc`、`unplugin-vue-components/vite` + `ElementPlusResolver` + `dts`、`@intlify/unplugin-vue-i18n/vite` + `include: [/locales/]`），与答文逐条对应，`import` 指向的是真实 npm 包，配置项无错 → 不改（宿主依赖离线不可执行属工具限制） |
| V3-126 | 存疑点为「@vue/devtools-api 离线不可用；断言做源码核对（Timeline 层注册…）」。实读确认：`setupDevtoolsPlugin({id,label,app}, (api) => {...})` 的调用形态正确，内部 `api.addTimelineLayer({id,label,color})` 注册图层、`api.addTimelineEvent({layerId, event:{time,title,data}})` 打点且**带 layerId**（与注册的图层 id 一致），并把 `trackOrderEvent` 挂到 `app.config.globalProperties` 供业务调用 —— 与答文「用官方 API 注册自定义 Timeline 层」完全一致 → 不改 |
| V3-127 | 存疑点为「vitest / @vue/test-utils 离线不可用；断言源码核对（VTU 测试写法…）」。实读确认：`mount` + `await wrapper.find("button").trigger("click")` + `expect(wrapper.text()).toContain(...)` + `expect(wrapper.emitted("change")?.[0]).toEqual([2])` 是标准 VTU 写法；`global.plugins` / `global.stubs` 注入方式正确，与答文「断言三板斧 + 全局依赖注入」一致 → 不改 |
| V3-128 | 存疑点为「@playwright/test 离线不可用；断言源码核对（Playwright 分层…）」。实读确认：两条 E2E 用例（登录成功跳转 + 未登录重定向）使用 `getByPlaceholder` / `getByRole` / `toHaveURL` / `getByTestId` 等语义定位器，与答文「E2E 管关键路径、断言 URL/文本」一致；末尾的分层速查表与答文自洽 → 不改 |
| V3-158 | 存疑点为「vue-i18n 离线不可用；断言源码核对（i18n 回退链…）」。实读确认：`createI18n({legacy:false, locale, fallbackLocale:["zh-CN","en"], messages})` 的回退链配置正确；`setLocale` 走「懒加载 → `setLocaleMessage` → 响应式切 `locale.value` → localStorage 持久化 → `documentElement.lang`」，与答文「切换语言四件事」逐项对应（dayjs/后端 Accept-Language 以注释标出）→ 不改 |
| 本组题面 | 存疑点为「`residue.py` 报题面含破折号 16 张（V3-158、210、223、227、247、252、263、295、307、460、493、495、496、500、512、SCN-013）；跨卡引用 1 处、**悬空 0 处**，归收尾链接终验」。核查：本组**跨卡引用无悬空**（唯一的 1 处引用有效），题面破折号属全库文本规整事项，不在本批 1 张卡范围内 → 本批不改，列入主会话待议 |

### 附：V3-227 同名卡说明

台账第三条记录「题库里 V3-227 有两张不同题面（自定义指令编译产物 / v-model 编译产物），本组清单只含前者；splice / baseline_run / before_diff / integrity 均按清单路径精确匹配避免误改后者」。实读核实：`02-框架与业务/` 下确有两张 `V3-227-*`（`V3-227-自定义指令的编译产物与生命周期钩子触发时机.md` 与 `V3-227-v-model-在编译后的完整产物是什么组件与原生.md`），组清单 `groups/g171.txt` 只列前者。**本批未对 V3-227 做任何改动**，冒烟中额外断言两张卡内容互不相同，确保后续处理不会误改同名卡。

## 4. 验证

- 局部语法校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g171.txt` → `touched 1 blocks 1 fails 0`。
- 实抽代码冒烟（`/tmp/tg171.mjs`，从卡片实际代码块抽取执行）：覆盖 7 张卡片，`ALL OK (7 cards)`。
  - 断言摘要：V3-263 **从卡片实抽 serialize 函数执行** —— 输出中不含裸 `<` `>` `&`、使用完整 4 位十六进制转义（`\u003C`/`\u003E`/`\u0026`）、`JSON.parse` 能**无损还原**原值、`</script>` 被中和；V3-124 / V3-126 / V3-127 / V3-128 / V3-158 做源码形状核对（三件套配置项、Timeline 层注册与 layerId 对应、VTU 断言三板斧与 global 注入、Playwright 语义定位器、i18n 回退链与懒加载切换四件事均齐备）；V3-227 断言两张同名卡内容互不相同。
- 未做全库复扫（由主会话统一执行）。
