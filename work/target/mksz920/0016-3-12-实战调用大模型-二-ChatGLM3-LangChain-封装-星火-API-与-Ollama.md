---
disableNunjucks: true
title: "实战调用大模型（二）：ChatGLM3、LangChain 封装、星火 API 与 Ollama"
date: 2026-11-22 09:30:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 实战调用大模型（二）：ChatGLM3、LangChain 封装、星火 API 与 Ollama

上一篇用 ModelScope 跑通了千问2，这一篇把调用版图补齐：用 Transformers 调本地 ChatGLM3（顺带学会半精度推理和流式输出）、把模型封装进 LangChain 框架、用三种姿势调讯飞星火 API（官方 SDK / HTTP / OpenAI 兼容接口），最后用 Ollama 在纯 CPU 机器上部署千问2，并揭示贯穿全场的「统一调用抽象」。这些 API 调用代码需要对应环境（GPU、密钥、Ollama），本机均未实测，均已标注；OpenAI 兼容模式则用一段纯标准库代码在本地完整复现。

## Transformers 调 ChatGLM3：半精度与两种推理

**ChatGLM** 是智谱 AI 自主研发的大型语言模型，也是比较早开源的大模型：最早开源 ChatGLM-6B，之后是 GLM3-6B，最新是 GLM4-9B。模型文件同样可从 ModelScope 或 Hugging Face 下载（如 ChatGLM3-6B-32K，git clone 拉取原始文件）。

用 Transformers 调用与上一篇类似，但有两个新知识点（需 GPU 与模型权重环境，本机未实测；代码按课程演示整理）：

```python
# chatglm3_demo.py —— Transformers 调 ChatGLM3-6B-32K（需模型权重与GPU环境，未在本机验证）
from transformers import AutoModelForCausalLM, AutoTokenizer

model_path = "./data/llm_app/llm/ChatGLM3-6B-32K"
# 分词器：trust_remote_code=True 信任模型自带的处理代码
tokenizer = AutoTokenizer.from_pretrained(model_path, trust_remote_code=True)
# 模型：device_map="auto" 自动选 GPU/CPU；ChatGLM3 文件拆得较细（7 个分片）
model = AutoModelForCausalLM.from_pretrained(
    model_path, device_map="auto", trust_remote_code=True)

# 半精度推理：FP32 参数转 FP16，省显存、提效率
model = model.half().eval()

def chatglm(prompt, history=[]):
    """非流式推理：一次返回完整结果。"""
    response, history = model.chat(
        tokenizer, prompt, history=history,
        temperature=0.1, top_p=0.8, top_k=20, max_length=8192)
    return response

def chatglm_stream(prompt, history=[]):
    """流式推理：stream_chat 返回迭代器，用 yield 逐段吐出。"""
    for response, history in model.stream_chat(tokenizer, prompt, history=history):
        yield response

print(chatglm("你好"))   # -> "你好！很高兴见到你，欢迎问我任何问题。"
for text in chatglm_stream("介绍一下你自己"):
    print(text, end="", flush=True)
```

两个要点：一是 **`model.half()` 半精度推理**：模型参数原是 FP32 全精度，转成 FP16 半精度可以节省显存、提高推理效率；二是 ChatGLM3 提供**非流式**（`model.chat`，一次性返回全部结果）与**流式**（`model.stream_chat`，返回迭代器，代码里用 yield 逐段输出）两种推理方式。流式的价值在交互体验：不必等全部生成完再展示，前几个 token 一出来就能上屏。上一篇千问2 的非流式调用「整体感觉更慢」就是这个原因。

## 接入 LangChain：继承 LLM 类，重写推理函数

**LangChain** 是一个开源框架，通过一套工具和接口让开发者用大语言模型实现复杂任务。它的六大核心组件：**模型（Models）、提示模板（Prompts）、数据检索（Indexes）、记忆（Memory）、链（Chains）、代理（Agents）**。本课程的 RAG 全流程就是在这些组件上搭起来的。

在 LangChain 里使用自己加载的开源模型，做法是**继承 LLM 类、重写推理函数**，把上一步的 ChatGLM 推理搬进去（示意代码，不同 LangChain 版本的类路径有差异，本机未实测）：

```python
# langchain_chatglm.py —— 把 ChatGLM3 封装进 LangChain（示意，未在本机验证）
from langchain.llms import LLM  # 旧版路径

class ChatGLM_LLM(LLM):
    @property
    def _llm_type(self):
        return "chatglm3"

    def _call(self, prompt, stop=None, **kwargs):
        # 把上面 ChatGLM3 的推理逻辑放进来
        response, _ = model.chat(tokenizer, prompt, history=[])
        return response

chatglm = ChatGLM_LLM()
print(chatglm("你好"))  # 框架自动调用 _call，返回结果
```

实例化后直接把提示词传给对象，框架会自动调用 `_call` 完成推理。其他开源模型同理，封装一次、处处可用，这是后面搭建 RAG 系统的地基。

## 三种姿势调讯飞星火

**星火大模型 API** 有 Light、Pro、Pro-128K、Max、4.0 Ultra 五个版本，各自独立计费。调用前需在讯飞星火平台注册应用，获取密钥（HTTP 调用的 key 与 SDK 调用的 key 是分开的）。星火的请求参数与其他大模型一致：模型类型（domain）、是否流式、temperature / max_tokens / top_k 等；提示词也遵循 system 指令、user 指令、AI 回复的消息约定。三种调用姿势（均需平台密钥，本机未实测；代码依据课程演示与官方格式整理）：

**姿势一：官方 Python SDK**。`pip install sparkai` 后声明 app_id、key、模型版本（如 V3，即 generalv3），用 `ChatSparkLLM` 类传入 URL、应用信息、domain 与生成参数，把提示词封装成消息列表送入生成函数即可。

**姿势二：HTTP 直接调用**。用 requests 向接口 URL 发 POST，header 里带 key，data 里放模型名、messages、stream 标志与生成参数；因为返回是流式的，需要不断解析每次返回的增量内容再输出。

**姿势三：OpenAI 兼容接口**。重点看这个：

```python
# spark_openai.py —— 用 OpenAI SDK 的姿势调星火（需平台密钥，未在本机验证）
from openai import OpenAI

client = OpenAI(
    api_key="<星火平台的 HTTP key>",   # 换成星火的 key
    base_url="https://spark-api.xf-yun.com/v1",  # 换成星火的 URL
)
response = client.chat.completions.create(
    model="generalv3",
    messages=[
        {"role": "system", "content": "你是一个乐于助人的助手。"},
        {"role": "user", "content": "介绍一下你自己"},
    ],
    temperature=0.7, top_p=0.9, max_tokens=4096,
    stream=True,
)
for chunk in response:  # stream=True 时返回迭代器
    print(chunk.choices[0].delta.content, end="", flush=True)
```

代码和调 OpenAI 几乎一模一样，只改了 `api_key` 和 `base_url` 两处。这就是「OpenAI 兼容接口」的意义：它已经成了大模型 API 的事实标准。

```mermaid
flowchart LR
    APP[业务代码<br/>OpenAI SDK 固定写法] --> RT{base_url 指向哪里}
    RT -->|api.openai.com| O[GPT 系列]
    RT -->|spark-api.xf-yun.com| SP[讯飞星火]
    RT -->|127.0.0.1:11434| OL[Ollama 本地模型]
    RT -->|其他厂商| OT[任意兼容厂商]
```

## 没有 GPU：Ollama 的 OpenAI 兼容调用

没有 GPU 也没关系。Ollama 底层是 llama.cpp，对 CPU 推理做了指令集优化，支持当前几乎所有开源模型，一行脚本就能装好。安装与启动（需本地安装 Ollama，本机未实测）：

```bash
curl -fsSL https://ollama.com/install.sh | sh   # shell 脚本安装
ollama --version                                # 检查安装是否成功
ollama serve                                    # 启动服务
ollama run qwen2:7b                             # 运行模型（自动下载模型文件）
```

`ollama run` 执行后，后台就起了一套 HTTP 服务，并且同样提供 **OpenAI 兼容的调用方式**：写法和调星火完全一样，只有三处不同：`base_url` 指向本地 Ollama 服务（端口一般是 **11434**）；`api_key` 随便写一个（本地部署没有严格校验）；`model` 填 `ollama run` 时用的模型名（如 `qwen2:7b`）。同样支持流式输出，返回迭代器逐块取出即可。

## 用纯标准库复现「OpenAI 兼容」全流程

OpenAI 兼容模式到底发生了什么？用一段纯标准库代码（http.server 起 HTTP 服务 + urllib 调用）在本地完整跑一遍：玩具服务校验 Bearer 头（值随意）、接收 JSON、按 SSE 风格推送 `data: {...}` 增量块与 `data: [DONE]`；客户端逐块解析 `delta.content`，拼出完整回答。回复文本由玩具服务固定生成，不伪造任何真实大模型输出：

```python
# openai_compat_demo.py —— 本地起一个「OpenAI 兼容」玩具服务并流式调用（纯标准库）
import io
import json
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

REPLY = "你好！我是部署在本机的玩具模型，这段话被切成小块、以流式方式推送给你。"


class CompatHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/v1/chat/completions":
            self.send_error(404)
            return
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            self.send_error(401, "missing bearer token")
            return
        length = int(self.headers.get("Content-Length", 0))
        payload = json.loads(self.rfile.read(length).decode("utf-8"))
        model = payload.get("model", "unknown")

        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        for i in range(0, len(REPLY), 4):  # 每 4 个字符推一块，模拟流式
            chunk = {"choices": [{"delta": {"content": REPLY[i:i + 4]}}]}
            self.wfile.write(("data: %s\n\n" % json.dumps(chunk, ensure_ascii=False)).encode("utf-8"))
            self.wfile.flush()
            time.sleep(0.03)
        self.wfile.write(b"data: [DONE]\n\n")
        self.wfile.flush()
        print("[服务端日志] 收到请求 model=%s, auth=%s" % (model, auth))

    def log_message(self, *args):
        pass  # 关闭默认访问日志


def client(base_url):
    payload = {
        "model": "qwen2:7b",
        "messages": [
            {"role": "system", "content": "你是一个乐于助人的助手。"},
            {"role": "user", "content": "介绍一下你自己"},
        ],
        "temperature": 0.7,
        "top_p": 0.9,
        "max_tokens": 4096,
        "stream": True,
    }
    req = urllib.request.Request(
        base_url + "/v1/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json",
                 "Authorization": "Bearer ollama"},  # 本地部署，key 随便写
    )
    print("[客户端] 请求 %s，model=%s，开始接收流式增量：" % (base_url, payload["model"]))
    answer = ""
    with urllib.request.urlopen(req) as resp:
        for raw in resp:
            line = raw.decode("utf-8").strip()
            if not line.startswith("data: "):
                continue
            data = line[len("data: "):]
            if data == "[DONE]":
                break
            delta = json.loads(data)["choices"][0]["delta"].get("content", "")
            answer += delta
            print(delta, end="", flush=True)  # 逐块打印 = 流式效果
    print()
    print("[客户端] 完整回答：%s" % answer)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), CompatHandler)
    port = server.server_address[1]  # 端口 0 = 自动分配空闲端口
    threading.Thread(target=server.serve_forever, daemon=True).start()
    time.sleep(0.3)
    client("http://127.0.0.1:%d" % port)
    server.shutdown()
```

本机 `python -I openai_compat_demo.py` 的真实运行结果：

```text
[客户端] 请求 http://127.0.0.1:34018，model=qwen2:7b，开始接收流式增量：
你好！我是部署在本机的玩具模型，这段话被切成小块、以流式方式推送给你。[服务端日志] 收到请求 model=qwen2:7b, auth=Bearer ollama

[客户端] 完整回答：你好！我是部署在本机的玩具模型，这段话被切成小块、以流式方式推送给你。
```

服务端日志证实了三件事：`model=qwen2:7b` 随请求体传到了服务端、`auth=Bearer ollama`（随便写的 key）被接受、增量块按流式推送后被客户端逐块拼回完整回答。把玩具服务换成 Ollama 或星火，把 `base_url` 和 `api_key` 换掉，业务代码一行不用改，这就是 OpenAI 兼容接口的威力。

## 小结与关键结论

- ChatGLM3（智谱 AI，ChatGLM-6B → GLM3-6B → GLM4-9B）用 Transformers 调用：`trust_remote_code=True` 加载，`model.half()` 转 FP16 半精度省显存，`model.chat` 非流式 / `model.stream_chat` 流式（迭代器 + yield）；
- LangChain 六大组件（模型/提示模板/数据检索/记忆/链/代理），接入自备模型的标准姿势：继承 LLM 类、重写 `_call`；
- 星火 API 五版本（Light/Pro/Pro-128K/Max/4.0 Ultra）独立计费，三种调用姿势：官方 SDK、HTTP POST、OpenAI 兼容接口；
- Ollama 在纯 CPU 机器上部署模型：`ollama serve` 起服务、`ollama run` 跑模型，OpenAI 兼容调用只需换 base_url（端口 11434）、api_key 随意写、model 填模型名；
- 全篇最重要的抽象：**OpenAI 接口已是事实标准**，同一套业务代码换 `base_url` + `api_key` 即可在星火、Ollama、各家云端模型之间无缝切换；
- 下一章开始 RAG 核心二的选型：向量 Embedding 模型。
