# 5-6 集成通义千问：OpenAI 兼容模型即插即用与 404 避坑

上一节把 api-key、base-url、model 三个参数抽进了 `.env`，这一节兑现它最大的收益：**换一家大模型供应商，Java 代码一行不改，只改 `.env` 里的三个值**。以通义千问为例走完整个接入流程——开通 API Key、找到 base-url、选好模型名——并重点排掉一个几乎人人会踩的 404 大坑：base-url 里多写了一个 `/v1`。文末用可复现的实验把这场"事故现场"完整摆出来。

## 一、为什么千问能"即插即用"

依赖里那个 `spring-ai-starter-model-openai`，名字里的 OpenAI 指的是**协议规范**，不是 OpenAI 这一家公司。只要某家模型服务实现了同一套 HTTP 接口（`POST /v1/chat/completions`，请求响应结构一致），Spring AI 的这套代码就能直接对接它。DeepSeek 是这样，通义千问的"OpenAI 兼容模式"也是这样，此外还有月之暗面、智谱、本地部署的 Ollama/vLLM 等。也就是说：

```mermaid
flowchart LR
    E[".env 文件<br>决定 连谁 / 用哪个模型"] --> Y["application.yml<br>占位符固定不变"]
    Y --> S["Spring AI OpenAI 协议代码<br>固定不变"]
    S --> D1[DeepSeek 平台]
    S --> D2[通义千问 DashScope]
    S --> D3[其他兼容平台]
```

yml 和 Java 代码从此"焊死"不动，供应商信息全部收敛在 `.env` 一处——这就是把配置抽出去的架构意义。

## 二、三步拿到千问的三件套

接入千问要做的事和接入 DeepSeek 完全同构：申请密钥、确认地址、选模型。

**第一步，拿 API Key。** 登录通义官网进入 API 服务，按文档指引注册并登录阿里云百炼平台，前往 API-Key 管理页创建一个密钥（可以写上用途描述，比如"SpringAI 实战"），创建后复制保存——密钥只在创建时能完整看到。

**第二步，确定 base-url。** 千问走的是 DashScope 的 **OpenAI 兼容模式**，官方 SDK 示例里给出的地址是 `https://dashscope.aliyuncs.com/compatible-mode/v1`。先记住它，但注意：放进 Spring AI 时末尾这个 `/v1` 要去掉，原因见下一节。

**第三步，选模型名。** 百炼的模型列表里可选的很多：通义千问系列有 `qwen-plus`（均衡）、`qwen-turbo`（快）、`qwen-max`（强），推理模型 `qwq-plus`；列表里还提供**托管版 DeepSeek**——`deepseek-v3` 是普通对话模型，`deepseek-r1` 是推理模型，名字与 DeepSeek 官方平台的命名并不一致，用之前要按百炼的列表来。

把三件套写进 `.env`（建议像上一节那样备份一份 `.env_qwen`）：

```text
OPENAI_API_KEY=sk-your-qwen-key
OPENAI_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode
OPENAI_MODEL=qwen-plus
```

覆盖原 `.env` 后重启应用，其余一切照旧。

## 三、404 大坑：/v1 撞车

接入千问最容易翻车的就是这一步。现象是：按 SDK 文档把 base-url 写成带 `/v1` 的地址，应用启动正常，一调用就报 404，错误信息里能看到一个可疑的路径片段——`v1/v1`。

根因是 URL 的拼接规则。Spring AI 的 OpenAI 客户端会把 **base-url** 和一个**固定的接口路径**（默认 `/v1/chat/completions`）拼成完整请求地址，`/v1` 是它自动补的：

```mermaid
flowchart TD
    A["base-url = .../compatible-mode"] --> C["拼接 /v1/chat/completions"]
    C --> OK[".../compatible-mode/v1/chat/completions<br>正确"]
    B["base-url = .../compatible-mode/v1"] --> D["再拼 /v1/chat/completions"]
    D --> BAD[".../compatible-mode/v1/v1/chat/completions<br>404 Not Found"]
```

有些平台的 SDK 你加不加 `/v1` 都能工作，但"DashScope 兼容模式 + Spring AI"这个组合不行：你写了 `/v1`，Spring AI 再补一个 `/v1`，就撞成了 `/v1/v1/...`，服务端自然找不到资源。所以给 Spring AI 用的 base-url 一律写到"平台根路径"为止，`/v1` 交给 Spring AI。

## 四、"OpenAI 兼容"到底兼容的是什么

既然协议是即插即用的根基，值得花一分钟看清它约定了哪些东西。一次对话调用无非四件事：**一个带鉴权的请求地址、一个请求体、一个响应体、一种流式方式**。请求头带 `Authorization: Bearer sk-你的密钥`；请求体是 JSON，声明模型名和一组按角色排列的消息；响应体里用 `choices` 数组带回回答；流式时响应变成上一章讲过的 SSE。把请求体摊开看：

```json
{
  "model": "qwen-plus",
  "messages": [
    {"role": "system", "content": "你是一个智能助手"},
    {"role": "user", "content": "你是谁"}
  ],
  "stream": false
}
```

各平台的差异只剩两处：**模型名的命名**（DeepSeek 官方叫 `deepseek-chat`，百炼托管版叫 `deepseek-v3`，这是前面强调命名要看各家列表的原因）和 **base-url 的域名与路径前缀**。接口形状完全一致——这就是为什么三件套一换，整条代码链路就能原样跑起来。目前主流的兼容平台大致如下：

| 平台 | base-url（不含 /v1） | 模型名示例 |
|---|---|---|
| DeepSeek 官方 | `https://api.deepseek.com` | deepseek-chat、deepseek-reasoner |
| 通义千问 DashScope | `https://dashscope.aliyuncs.com/compatible-mode` | qwen-plus、qwq-plus、deepseek-v3 |
| 本地 Ollama | `http://localhost:11434` | 按本地拉取的模型名 |

## 五、实测：mock 复现 404 现场

真实调用 DashScope 需要计费 API Key（本文未做真机验证），下面用本地 mock 服务做**等价复现**：mock 只接受精确的 `/v1/chat/completions` 路径并记录每次请求的完整路径，行为与 DashScope 一致——路径对了就 200，多一段就 404。环境仍是 Spring Boot 3.5.0 + Spring AI 1.0.0，maven 容器打包、temurin:21 容器运行，三组实验逐一切换 `.env` 并重启。

**实验 A：base-url 不带 `/v1`，模型 `qwen-plus`** —— 请求正常：

```text
[A] /hello/chat -> HTTP 200 | body: 你好，我是拉狗狗，你的智能助手，可以随时帮你解答问题。
[A] mock saw path=/v1/chat/completions status=200 model=qwen-plus
```

mock 记录到的请求路径正是 `/v1/chat/completions`——证实 `/v1` 由 Spring AI 自动拼接，`.env` 里不用写。

**实验 B：base-url 带 `/v1`** —— 完整复现课程里的事故：

```text
[B] mock saw path=/v1/v1/chat/completions status=404 model=qwen-plus
[B] /hello/chat -> HTTP 500 | body: {"status":500,"error":"Internal Server Error",...}
[B][ERR] org.springframework.ai.retry.NonTransientAiException: HTTP 404 - {"error":{"message":"Not Found"}}
```

多出来的那段 `v1/v1` 清晰可见：mock 返回 404，Spring AI 抛出 `NonTransientAiException: HTTP 404`，接口对调用方表现为 500。在真实 DashScope 上，你会看到一模一样的 404。

**实验 C：只改模型名为 `deepseek-v3`** —— 也就是百炼托管的 DeepSeek：

```text
[C] mock saw path=/v1/chat/completions status=200 model=deepseek-v3
[C] /hello/chat -> HTTP 200
```

三次实验里 Java 代码、yml 都没动过，变的只有 `.env` 的两行。

## 六、验收与恢复

配置生效后最直观的验收方式就是问一句"你是谁"：千问系模型会自报家门是通义千问（推理模型会说是 QWQ），如果 `.env` 里换成了百炼托管的 `deepseek-v3`，它又会介绍自己是深度求索的 AI 助手。模型"自我认知"各家不同，属于正常现象，能对上你配置的模型即可。体验完想切回 DeepSeek 官方平台，把 `.env` 换回原来的三行、重启就好——两个平台都保留一份备份文件，切换成本约等于零。

## 小结

- `spring-ai-starter-model-openai` 对接的是 OpenAI 协议规范；任何兼容平台（DeepSeek、DashScope 兼容模式等）都只需改 `.env` 三个值即可接入。
- 千问三件套：百炼控制台创建 API Key；base-url 用 `https://dashscope.aliyuncs.com/compatible-mode`（不带 `/v1`）；模型名按百炼模型列表写（qwen-plus/qwq-plus/deepseek-v3 等）。
- base-url 多写 `/v1` 会与 Spring AI 自动拼接的 `/v1/chat/completions` 撞成 `/v1/v1/...`，实测复现出 `HTTP 404` 与 `NonTransientAiException`。
- 百炼托管版 DeepSeek 的模型名与 DeepSeek 官方平台不同：`deepseek-v3` 对应普通模型，`deepseek-r1` 对应推理模型。
- 用"你是谁"可以快速验收配置是否生效；多备几份 `.env_xxx` 文件，供应商切换只改一行激活哪个配置。
