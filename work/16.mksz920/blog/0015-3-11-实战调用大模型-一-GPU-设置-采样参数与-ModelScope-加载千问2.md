---
disableNunjucks: true
title: "实战调用大模型（一）：GPU 设置、采样参数与 ModelScope 加载千问2"
date: 2026-11-22 09:28:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 实战调用大模型（一）：GPU 设置、采样参数与 ModelScope 加载千问2

从这一课开始进入实战，用四种方式把大模型真正跑起来：ModelScope 调本地千问2、Transformers 调本地 ChatGLM3、HTTP 调讯飞星火 Spark、HTTP 调 Ollama 部署的千问2，覆盖本地模型、在线 API、CPU 部署三条路线。本课是实战第一篇：先学会查看和设置 GPU，再彻底搞懂控制输出随机性的四个采样参数（temperature、top_k、top_p、max_tokens），最后用 ModelScope 完整走一遍千问2 的下载、加载、分词与推理。

## 第零步：认识你的 GPU

调模型前先摸清硬件。`nvidia-smi` 命令可以查看本机 GPU 的全部关键信息：驱动版本、CUDA 版本、显卡型号、显存、利用率，以及当前占用 GPU 的进程列表（需 GPU 环境，本机无独立显卡，未实测）。课程讲师的机器显示：驱动 450、CUDA 11.0、四张 TITAN RTX、每张显存 24GB。看 GPU 状态主要盯两个指标：**显存**（决定能不能装下模型）和**利用率**（决定推理快慢）。

多显卡机器上，如果只想让程序用其中某几张卡，设置环境变量 `CUDA_VISIBLE_DEVICES` 即可（需要 GPU 环境，未实测）：

```python
import os
os.environ['CUDA_VISIBLE_DEVICES'] = '2'  # 注意：是字符串 '2'，不是数值 2
```

设置后，整个 CUDA 环境里所有用到 GPU 的代码都只会使用第 2 号（即第三张）显卡，其余显卡对程序「不可见」。

## 控制随机性的四个采样参数

大模型预测下一个 token 时，先输出所有 token 的概率，再按规则选出最终输出的那个。控制「怎么选」的参数有四个，理解它们是调教模型输出的基本功：

| 参数 | 机制 | 特点 |
|---|---|---|
| temperature | softmax 前把 logits 除以 T，平滑概率分布 | T=1 不变；T<1 概率集中（大的更大）；T>1 概率平均化 |
| top_k | 只在概率最高的 k 个 token 里随机挑一个 | 候选个数固定；k=1 永远输出最高概率 token，输出完全确定 |
| top_p | 按累积概率截断，在前 p 比例的 token 里随机挑 | 候选个数动态，取决于概率分布的形状 |
| max_tokens | 停止生成前可生成的最大 token 数 | 控制输出长度上限 |

```mermaid
flowchart LR
    L[logits 模型输出] -->|除以 temperature| SM[softmax 概率分布]
    SM --> F{候选过滤}
    F -->|top_k 固定 k 个| S[按概率随机采样]
    F -->|top_p 累积概率达 p 即停| S
    S --> OUT[输出 token]
    OUT -.生成个数上限.-> MT[max_tokens]
```

temperature 作用在 softmax 公式上：Softmax_T(z)_j = e^(z_j/T) / Σ_i e^(z_i/T)。用一段纯标准库代码，把课程中 numpy/torch 的演示完整复现一遍（同样的 logits 三个数值 2.0、1.0、0.1，结果可复现）：

```python
# gen_params.py —— temperature / top_k / top_p 三个采样参数演示（纯标准库）
import io
import math
import random
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

LOGITS = [2.0, 1.0, 0.1]  # 进入 softmax 之前的模型输出
TOKENS = ["T0", "T1", "T2"]


def softmax(logits, temperature=1.0):
    z = [x / temperature for x in logits]
    m = max(z)
    exps = [math.exp(x - m) for x in z]  # 减最大值防溢出，结果等价
    s = sum(exps)
    return [e / s for e in exps]


def top_k_sample(probs, k, seed=42, n=6):
    """前 k 个最大概率 token 里随机挑一个；k=1 时永远输出最高概率 token。"""
    order = sorted(range(len(probs)), key=lambda i: -probs[i])
    cand = order[:k]
    total = sum(probs[i] for i in cand)
    rng = random.Random(seed)
    samples = []
    for _ in range(n):
        r = rng.random() * total
        acc = 0.0
        for i in cand:
            acc += probs[i]
            if r <= acc:
                samples.append(TOKENS[i])
                break
    return samples


def top_p_sample(probs, p, seed=42, n=6):
    """按累积概率截断：候选个数动态，累计到 p 即停。"""
    order = sorted(range(len(probs)), key=lambda i: -probs[i])
    cand, acc = [], 0.0
    for i in order:
        cand.append(i)
        acc += probs[i]
        if acc >= p:
            break
    rng = random.Random(seed)
    samples = []
    for _ in range(n):
        r = rng.random() * acc
        a = 0.0
        for i in cand:
            a += probs[i]
            if r <= a:
                samples.append(TOKENS[i])
                break
    return cand, samples


if __name__ == "__main__":
    print("原始 logits:", LOGITS)
    for t in (1.0, 0.1, 10.0):
        probs = softmax(LOGITS, t)
        print("temperature=%-4s -> %s" % (t, ["%.3f" % p for p in probs]))
    print()
    probs = softmax(LOGITS, 1.0)
    print("top_k  k=1 ->", top_k_sample(probs, k=1))
    print("top_k  k=2 ->", top_k_sample(probs, k=2))
    cand, samples = top_p_sample(probs, 0.5)
    print("top_p  p=0.5 候选=%s ->" % cand, samples)
    cand, samples = top_p_sample(probs, 0.9)
    print("top_p  p=0.9 候选=%s ->" % cand, samples)
```

本机 `python -I gen_params.py` 的真实运行结果：

```text
原始 logits: [2.0, 1.0, 0.1]
temperature=1.0  -> ['0.659', '0.242', '0.099']
temperature=0.1  -> ['1.000', '0.000', '0.000']
temperature=10.0 -> ['0.366', '0.331', '0.303']

top_k  k=1 -> ['T0', 'T0', 'T0', 'T0', 'T0', 'T0']
top_k  k=2 -> ['T0', 'T0', 'T0', 'T0', 'T1', 'T0']
top_p  p=0.5 候选=[0] -> ['T0', 'T0', 'T0', 'T0', 'T0', 'T0']
top_p  p=0.9 候选=[0, 1] -> ['T0', 'T0', 'T0', 'T0', 'T1', 'T0']
```

结果与课程演示一致：T=1 时概率 0.66/0.24/0.10 保持原状；T=0.1 时概率几乎全部集中到 T0（接近 1.000）；T=10 时三个 token 概率几乎平均（0.37/0.33/0.30）。采样部分同样印证了机制：k=1 六次采样全是 T0（输出完全确定，所以为了多样性一般不取 1）；k=2 偶尔采出 T1；top_p 则展示了它「动态候选」的本质：同一份分布，p=0.5 只留 1 个候选（T0 自己就占 0.659），p=0.9 才扩到 2 个。注意：temperature 只改变概率分布，不决定选哪个 token；真正做选择的是 top_k / top_p 后的随机采样。

## 千问2 与 ModelScope 加载实战

**千问2（Qwen2）**是阿里云通义千问团队研发的新一代开源大语言模型，提供 0.5B、1.5B、7B、72B 多种尺寸，还有一个 MoE 混合专家版本（总参数 57B、每个专家 14B）；版本演进为千问1 → 千问1.5 → 千问2 → 千问2.5，本课用千问2 演示。

模型文件从 ModelScope 或 Hugging Face 下载，ModelScope 上通过 git clone 即可拉取 Qwen2-7B-Instruct 的全部文件：模型参数文件、分词信息、词表、模型配置，国内速度很快。使用前安装 `pip install modelscope`，它内部封装的就是 Hugging Face 的 transformers 包。加载与调用代码如下（需要 GPU/大内存环境与已下载的模型权重，本机不具备，未实测；代码按课程演示整理）：

```python
# qwen2_modelscope.py —— ModelScope 加载千问2-7B-Instruct（需模型权重与GPU环境，未在本机验证）
import os
from modelscope import AutoModelForCausalLM, AutoTokenizer, GenerationConfig

model_path = "./data/llm_app/llm/Qwen2-7B-Instruct"

# 加载模型参数，device_map="auto" 自动选 GPU/CPU
model = AutoModelForCausalLM.from_pretrained(model_path, device_map="auto")
# 初始化分词器
tokenizer = AutoTokenizer.from_pretrained(model_path)
# 加载生成配置（温度、top_k、top_p 等都在这里，可按需修改）
gen_config = GenerationConfig.from_pretrained(model_path)

# 分词测试：一段中英混合文本
ids = tokenizer("你好，Are you OK")
print(ids)                       # 输出各 token 在词表中的 ID，共 5 个 token
print(tokenizer.decode(ids[0]))  # decode 可把 ID 解码回文本验证

# 推理封装：可调四个采样参数
def run_prompt(prompt, temperature=0.1, top_k=20, top_p=0.8, max_new_tokens=2048):
    gen_config.temperature = temperature
    gen_config.top_k = top_k
    gen_config.top_p = top_p
    messages = [
        {"role": "system", "content": ""},
        {"role": "user", "content": prompt},
    ]
    # 套用模型自带的 chat 模板，把对话组织成模型认识的输入文本
    text = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    model_inputs = tokenizer([text], return_tensors="pt").to(model.device)
    generated_ids = model.generate(
        model_inputs.input_ids,
        max_new_tokens=max_new_tokens,
        generation_config=gen_config,
    )
    return tokenizer.decode(generated_ids[0], skip_special_tokens=True)
```

这条链路正好对应上一课讲的「模型文件四件套」与「推理三步」：`AutoModelForCausalLM` 加载参数文件，`AutoTokenizer` 加载分词信息与词表，`GenerationConfig` 承载模型配置；`run_prompt` 里先把 prompt 套进 chat 模板，再分词成 token、调用 `model.generate` 推理、最后 decode 回文本。分词的中间产物也值得看一眼：输入「你好，Are you OK」被切成 **5 个 token**：「你好」一个、逗号一个、「Are / you / OK」 各一个，用 `decode` 把 ID 逐个转回文本即可验证。

## 实战中怎么调这些参数

结合四参数的机制，可以给出几条实战取向：**企业制度问答、数据抽取**这类要求答案稳定的场景，把 temperature 调低（课程代码默认 0.1），让概率集中、输出可复现；**文案生成、头脑风暴**这类创意场景则调高 temperature 或放宽 top_p/top_k，换取多样性；max_tokens 按「最长答案的长度上限」设置即可，设太大只浪费显存和时间。注意课程演示里特意把默认 temperature 设为 0.1 而不是 0：多数推理框架对 0 有特殊处理（近似贪心解码），且极低温度在浮点运算下更稳定，是常见的工程习惯。

## 小结与关键结论

- `nvidia-smi` 看 GPU：驱动、CUDA 版本、型号、显存、利用率；关键指标是显存与利用率；`CUDA_VISIBLE_DEVICES`（字符串）限定程序可见的显卡；
- 四个采样参数：temperature 平滑概率分布（<1 集中、>1 平均），top_k 固定候选个数、top_p 动态候选（按累积概率），max_tokens 限长度；k=1 / p 极小时输出完全确定；
- 纯 Python 复现与课程演示数值一致：logits [2.0, 1.0, 0.1] 在 T=1/0.1/10 下分别为 0.66/0.24/0.10、趋近 1.0/0/0、0.37/0.33/0.30；
- 千问2 提供 0.5B~72B 与 MoE-57B(A14B) 多种尺寸；ModelScope git clone 下载、modelscope 包封装 transformers；
- ModelScope 调用链：AutoModelForCausalLM(device_map=「auto」) + AutoTokenizer + GenerationConfig → apply_chat_template → generate → decode；
- 下一课继续实战：Transformers 调 ChatGLM3、HTTP 调讯飞星火、Ollama 调千问2 与流式输出。
