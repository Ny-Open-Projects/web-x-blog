# 没有 GPU 如何调用大模型：三种方式与推理流水线

人工智能有"三驾马车"：算法、数据、算力——算力通常指 GPU 资源。想跑大模型却没有 GPU，是不是就没戏了？并不是。本文先讲清大模型为什么依赖 GPU、一次推理到底发生了什么，然后给出三种调用方式：有 GPU 用 transformers 直调、没 GPU 用 Ollama 在 CPU 上跑、或者直接调厂商 API——并说明各自适合什么场景。

## 为什么大模型偏爱 GPU

GPU 与 AI 的缘分始于 2012 年：Hinton 的学生 Alex 用两块 GPU 显卡拿下当年 ImageNet 冠军，直接开启了深度学习时代，也带火了 GPU。直到今天，拥有 GPU 的数量仍然是一家公司 AI 竞争力的直观体现。

为什么 GPU 特别适合大语言模型？从两头看就明白了。一头是**大模型的计算特点**：底层 Transformer 架构包含大量神经元计算和矩阵计算，而它们都可以拆成**简单的乘法和加法**——也就是说，大模型需要执行海量但简单的运算。另一头是**硬件架构的差异**：

```mermaid
flowchart LR
    subgraph CPU
        CC[少量计算核<br/>笔记本4核 服务器32/64核] --- CU[复杂的控制单元<br/>负责全局调度]
    end
    subgraph GPU
        GC[海量计算单元<br/>CUDA core 通用并行<br/>Tensor core 专攻矩阵] --- GU[较薄弱的控制单元]
    end
    T[大模型 海量简单乘加运算] -.契合.-> GC
```

CPU 是计算机的"总指挥"，核数少但控制单元复杂，擅长复杂的调度和逻辑控制；GPU 反其道而行——塞进海量计算单元（英伟达的 GPU 中分为通用并行的 CUDA core 和专为矩阵计算设计的 Tensor core），控制单元相对薄弱。海量简单运算交给海量小核并行处理，正是 GPU 的主场。差距有多大？谷歌早期训练猫狗识别的图像分类器用了约 1.6 万个 CPU，而一块 GPU 就能达到同样的效果。

## 一次推理到底发生了什么

先看真实的大模型文件由什么组成（以千问 2 的模型文件为例）：

| 组成部分 | 内容 |
|---|---|
| 模型参数文件 | 7B、72B 这些参数就存在这里 |
| 分词信息 | 如何分词与反分词的具体操作 |
| 词表 | 全部 token 的清单 |
| 模型配置 | 模型结构、有多少层等 |

推理过程分三步：**加载分词算法 → 加载模型参数 → 推理生成答案**。输入文本先经分词器转成词表里的 token，token 进入模型算出输出 token，再经逆分词转回文本——完成一次推理。

```mermaid
flowchart LR
    A[输入文本] -->|第一步 加载分词算法| B[token 序列]
    B -->|第二步 加载模型参数| C[模型逐 token 生成]
    C --> D[输出 token 序列]
    D -->|第三步 逆分词| E[输出文本]
```

用一段纯标准库的玩具代码可以把这三步完整跑出来（模拟声明：真实的"模型参数"是数百亿个权重，这里用字符级 bigram 统计代替，机制同构）：

```python
# inference_pipeline.py —— 大模型推理三步骤玩具版（纯标准库，模拟）
import collections
import io
import random
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

# —— 第 0 部分：模型"文件"（四件套）——
CORPUS = ("公司实行朝九晚六的考勤制度，迟到要扣分。"
          "年假需要提前三天申请，年假期间工资照发。"
          "报销单要在十五天内提交，报销流程走线上审批。")

CONFIG = {"arch": "toy-bigram", "layers": 1, "max_new_tokens": 14}  # 模型配置

SPECIAL = ["<PAD>", "<UNK>"]                                        # 特殊 token
CHARS = sorted(set(CORPUS))
VOCAB = {tok: i for i, tok in enumerate(SPECIAL + CHARS)}           # 词表
ID2TOK = {i: tok for tok, i in VOCAB.items()}
UNK = VOCAB["<UNK>"]

PARAMS = collections.defaultdict(collections.Counter)               # 参数文件
for a, b in zip(CORPUS, CORPUS[1:]):
    PARAMS[VOCAB[a]][VOCAB[b]] += 1


def tokenize(text):
    """第一步：加载分词算法，把文本转成词表里的 token id。"""
    ids = [VOCAB.get(ch, UNK) for ch in text]
    return ids


def generate(prompt_ids, seed=3):
    """第二步：加载模型参数，逐 token 按概率抽样生成。"""
    rng = random.Random(seed)
    cur = prompt_ids[-1]
    out = []
    for _ in range(CONFIG["max_new_tokens"]):
        cands = PARAMS.get(cur)
        if not cands:
            break  # 上下文走到词表外（UNK）或句尾，停止生成
        chars = list(cands)
        weights = [cands[c] for c in chars]
        cur = rng.choices(chars, weights=weights)[0]
        out.append(cur)
    return out


def detokenize(ids):
    """第三步：把 token id 逆分词回文本。"""
    return "".join(ID2TOK[i] if i != UNK else "□" for i in ids)


def infer(prompt):
    ids = tokenize(prompt)
    new_ids = generate(ids)
    print("输入文本：%s" % prompt)
    print("第一步 分词    -> %s" % [ID2TOK[i] for i in ids])
    print("第二步 生成    -> %s 个新 token %s" % (len(new_ids), new_ids))
    print("第三步 逆分词  -> %s" % detokenize(new_ids))
    print("-" * 56)


if __name__ == "__main__":
    infer("年假期间工资照发。")
    infer("五险一金怎么缴？")
```

本机 `python -I inference_pipeline.py` 的真实运行结果：

```text
输入文本：年假期间工资照发。
第一步 分词    -> ['年', '假', '期', '间', '工', '资', '照', '发', '。']
第二步 生成    -> 14 个新 token [26, 8, 50, 43, 31, 15, 3, 22, 37, 44, 51, 26, 8, 50]
第三步 逆分词  -> 年假需要提前三天申请，年假需
------------------------------------------------------------
输入文本：五险一金怎么缴？
第一步 分词    -> ['五', '<UNK>', '<UNK>', '<UNK>', '<UNK>', '<UNK>', '<UNK>', '<UNK>']
第二步 生成    -> 0 个新 token []
第三步 逆分词  ->
------------------------------------------------------------
```

第一个输入全部落在词表内，模型顺利接龙出"年假需要提前三天申请"；第二个输入除了"五"以外全是**词表外的 UNK**，模型一步都接不上去。这也解释了为什么真实大模型要用 BPE 子词分词（见上一课）——让常见组合都能映射到词表内，从根上减少 UNK。

## 方式一：有 GPU——transformers 直接调用

有 GPU 时最直接的方式是用 Hugging Face 的 transformers 库。流程与上面的三步完全对应：先用环境变量指定使用哪些 GPU（不设置则默认使用机器上全部显卡），再用 `AutoTokenizer` 加载分词器、`AutoModelForCausalLM` 加载模型参数——`device_map="auto"` 会自动识别机器上有无 GPU，有则用 GPU，没有则退回 CPU。推理时传入提示词，并设定 **temperature、top_p、top_k** 三个生成参数（控制随机性，后面实战课会详解）。

以下为示意代码（需要安装 transformers 并下载模型权重，通常数 GB 到数十 GB；本机无此环境，未实测）：

```python
# need_gpu.py —— transformers 直调大模型（示意，需 GPU/大模型环境，未在本机验证）
from transformers import AutoTokenizer, AutoModelForCausalLM

tokenizer = AutoTokenizer.from_pretrained("Qwen/Qwen2-7B")
model = AutoModelForCausalLM.from_pretrained("Qwen/Qwen2-7B", device_map="auto")

inputs = tokenizer("介绍一下你自己", return_tensors="pt")
outputs = model.generate(**inputs, temperature=0.7, top_p=0.9, top_k=50)
print(tokenizer.decode(outputs[0]))
```

## 方式二：没有 GPU——Ollama 让 CPU 也能跑

没有 GPU 也想在本地跑模型，推荐 **Ollama**。它支持 Linux、Windows、macOS 全平台，CPU 和 GPU 部署都支持。推荐它而不是直接用 transformers 在 CPU 上硬跑（后者速度会很慢），核心原因是 Ollama 背后的推理框架 **llama.cpp** 对 CPU 推理做了大量优化——包括指令集层面的优化——能明显加速推理；同时它支持几乎所有主流开源模型（千问、Llama 等）。

使用非常简单（以下命令需要先安装 Ollama，本机未部署，未实测）：

```bash
# 官方脚本安装 Ollama（Linux/macOS）
curl -fsSL https://ollama.com/install.sh | sh

# 加载并运行千问模型：自动下载模型文件并启动服务
ollama run qwen2
```

一个很友好的设计：`ollama run` 启动服务之后，Ollama 提供**与 OpenAI 完全一致**的接口调用方式——你的业务代码调 OpenAI SDK 怎么写，调本地 Ollama 就怎么写，换模型不换代码。

## 方式三：厂商 API——零硬件直接用

如果连本地部署都不想做，第三种方式是直接调用大模型厂商的 API。API 按梯度收费（部分模型免费），总体规律是**模型能力越强、收费越高**。使用流程：在厂商开发平台注册账号 → 创建应用并生成密钥 key → 用 key 调用平台 API。绝大多数厂商也提供与 OpenAI 一致的接口格式——之前用 OpenAI 的代码切换到国内厂商，几乎不用改动，无缝迁移。

国内主流大模型 API 一览：

| 厂商 | API / 模型 |
|---|---|
| 百度 | 百度千帆 |
| 腾讯 | 腾讯混元 |
| 阿里 | 通义千问 |
| 讯飞 | 星火大模型 |
| 字节 | 豆包大模型 |
| 月之暗面 | Kimi Chat |
| 智谱AI | GLM 系列 |
| 深度求索 | DeepSeek |

几乎所有主流大模型（无论开源闭源）都提供了对外 API——开源模型厂商同样在云上卖 API，两条路线并不互斥。

## 三种方式怎么选

```mermaid
flowchart TD
    S[如何调用大模型] --> Q1{数据能出域吗}
    Q1 -->|不能| Q2{有 GPU 或大内存吗}
    Q2 -->|有| W1[transformers 直调<br/>GPU 推理 最快]
    Q2 -->|没有| W2[Ollama CPU 推理<br/>llama.cpp 优化 免费]
    Q1 -->|能| Q3{流量大吗 追求极致能力吗}
    Q3 -->|验证期/低频| W3[厂商 API<br/>零硬件 按 token 付费]
    Q3 -->|高频/特定模型| W1
```

三种方式的本质差异是**算力归谁**：自己买算力（GPU/ CPU）、借 Ollama 的优化把算力需求降下来，或者干脆租用厂商的算力按量付费。数据敏感性是第一道判断——涉及企业私有数据的 RAG 系统，本地部署（方式一/二）通常是必选项。

## 小结与关键结论

- GPU 适合大模型的原因：Transformer 计算可拆成海量简单乘加，与 GPU 海量计算单元（CUDA core / Tensor core）的并行架构精准契合——1.6 万个 CPU 的活，一块 GPU 就能干；
- 大模型文件四件套：参数文件、分词信息、词表、模型配置；推理三步：加载分词算法 → 加载模型参数 → 推理生成（token 进，token 出，逆分词回文本）；
- 方式一 transformers 直调：`device_map="auto"` 自动选 GPU/CPU，生成参数 temperature / top_p / top_k；
- 方式二 Ollama：全平台、CPU/GPU 双支持、llama.cpp 指令集优化、OpenAI 兼容接口，是没有 GPU 时的本地首选；
- 方式三厂商 API：按 token 梯度付费、注册即用、OpenAI 兼容格式无缝迁移，是快速验证期的首选；
- 下一课讲"火眼金睛"：如何分辨大模型的好坏。
