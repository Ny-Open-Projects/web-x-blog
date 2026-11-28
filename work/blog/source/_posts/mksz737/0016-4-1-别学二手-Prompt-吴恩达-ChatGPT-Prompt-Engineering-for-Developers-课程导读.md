---
disableNunjucks: true
title: "别学二手 Prompt：吴恩达《ChatGPT Prompt Engineering for Developers》课程导读"
date: 2026-11-21 09:30:00
categories: [提示词工程与大模型实战]
tags: [提示词工程与大模型实战]
---

# 别学二手 Prompt：吴恩达《ChatGPT Prompt Engineering for Developers》课程导读

提示词工程之所以火出圈，除了 ChatGPT 本身，很大程度上要归功于吴恩达（Andrew Ng）在 DeepLearning.AI 上推出的免费短课《ChatGPT Prompt Engineering for Developers》。网上随处可见「翻译加字幕」的搬运版，但有一件事值得先说清楚：学前沿技术，一定要回到一手资料，它更准确、也更完整。下面给出这门课的正确打开方式、一张课程内容地图，以及把第一个代码示例跑起来的完整环境配置，从这里正式进入提示词的实操环节。

## 一、一手资料的三个理由

第一手与第三手的差距，在这门课上是具体的。官网（DeepLearning.AI → Short Courses → ChatGPT Prompt Engineering for Developers → Enroll for Free）提供的不只是视频，还有**配套笔记**和**在线 Jupyter 环境**：左侧视频讲解、右侧可以直接运行代码并看到返回结果，边学边练，这是任何搬运视频给不了的体验。

第二，语言问题没有想象中大。课程只有英文字幕，没有官方中文，但这恰恰是机会。前沿技术的英文表述更准确，先认识这些单词，再去刷其他视频时会不断「重逢」，耳濡目染就听懂了。实在吃力，可以先挂第三方翻译字幕过渡，但尽量逐步转回英文字幕。这本质上是在训练听感，和写 Prompt 是同一个道理：经常写、经常练，才知道怎么把一件事表述清楚。

第三，这门课虽然是「ChatGPT 的提示词工程」，但 ChatGPT 只是 LLM 的典型范例：课程里的原则、笔记、示例**适用于所有大语言模型**，学一次通吃。

## 二、课程内容地图

先给课程画一张图，后面几章的内容都在这张图上展开：

```mermaid
mindmap
  root((Prompt Engineering<br>for Developers))
    简介
      基础 LLM 与指令调优 LLM
    编写原则
      清晰具体的指令
      给模型时间去思考
      局限性与幻觉
    迭代优化
      产品说明书到营销文案
      长度/重点/格式三轮打磨
    四大应用范式
      概括
      推断
      转换
      扩展
    对话聊天
      聊天机器人
      订餐机器人
```

开篇的关键概念是**基础 LLM 与指令调优 LLM** 的区别。基础 LLM 在海量文本上训练「预测下一个词」：你给它「从前有一只独角兽」，它会续写独角兽故事；你问它「法国的首都是什么」，它可能接着输出「法国最大的城市是什么」，因为互联网语料里这类考题常常成对出现。指令调优 LLM 则是用「指令—回答」数据微调、再用 RLHF（人类反馈强化学习）打磨过的模型，你问首都，它答「巴黎」。**日常应用应默认使用指令调优模型**，这也是整门课的实践对象。

课程主体是两大原则（清晰具体、给思考时间），随后用一个贯穿案例教「迭代优化」：从产品说明书生成营销文案，经历「太长（限 50 词）→ 重点跑偏（指定目标人群与属性）→ 需要表格（指定列名与格式）」三轮打磨。之后是四大应用范式：概括（单文档与多文档评论摘要）、推断（情感、愤怒识别、提取产品与公司名、主题提取）、转换（翻译、语气调整、格式转换、拼写纠正）、扩展（按客户情绪定制回复邮件、温度系数），最后落到多轮对话与订餐机器人。

## 三、跑通第一行代码：环境与 get_completion

课程的全部示例都建立在一个封装函数之上。以下是笔记原版的环境配置（Jupyter 环境，安装 openai 与 python-dotenv）：

```python
!mkdir /home/aistudio/external-libraries
!pip install openai -t /home/aistudio/external-libraries
!pip install python-dotenv -t /home/aistudio/external-libraries

import sys
sys.path.append('/home/aistudio/external-libraries')
```

然后是核心的 `get_completion` 函数（来源：课程中文笔记《提示词工程-学习笔记》，基于 openai 旧版 SDK）：

```python
import openai
import os
from dotenv import load_dotenv, find_dotenv

_ = load_dotenv(find_dotenv())  # 读取 .env 文件中的环境变量
openai.api_key = os.getenv('OPENAI_API_KEY')  # 设置 API_KEY

# 一个封装 OpenAI 接口的函数，参数为 Prompt，返回对应结果
def get_completion(prompt, model="gpt-3.5-turbo"):
    '''
    prompt: 对应的提示
    model: 调用的模型，默认为 gpt-3.5-turbo(ChatGPT)，有内测资格的用户可以选择 gpt-4
    '''
    messages = [{"role": "user", "content": prompt}]
    response = openai.ChatCompletion.create(
        model=model,
        messages=messages,
        temperature=0,  # 模型输出的温度系数，控制输出的随机程度
    )
    return response.choices[0].message["content"]
```

两个关键点：其一，`temperature=0` 表示让输出尽可能稳定、可复现：做任务型 Prompt（摘要、推断、格式转换）时这是默认选择，做创意生成时才调高温度；其二，messages 里的 `role: user` 是对话消息结构的最简形式，后面讲到聊天机器人时会扩展为 system/user/assistant 多角色。需要说明的是：这段代码要真实运行需要 OpenAI API Key 与对应网络环境（以及旧版 openai SDK，新版 SDK 中接口已改为 `OpenAI().chat.completions.create`）；无法本机验证的「运行结果」就不贴了，代码以课程笔记原版为准。

## 四、把局限说在前面

课程在讲完两大原则后专门有一节「局限性」，值得提前知道：模型可能对它不了解的内容「编造」出听起来合理的答案（幻觉问题）。所以提示词技巧能大幅提升输出质量，但不能消除「输出错误」本身，关键业务里永远要保留人工核验环节。这也是把这门课推荐为「第一个系统教材」的原因之一：它从第一天就教你不迷信模型。

## 小结

- 学前沿技术先找一手资料：官方课程自带笔记与 Jupyter 可运行环境，二手搬运视频多为引流。
- 这门课教的是思路而非模板：抓「怎么想、怎么拆解」，把原则用活，比背几十个、几百个现成 Prompt 都重要。
- 官方入口：DeepLearning.AI → Short Courses → ChatGPT Prompt Engineering for Developers（免费注册）；建议直接用英文字幕学习，训练专业术语的听感。
- 课程地图：两大原则 → 迭代优化（长度/重点/格式三轮打磨）→ 概括、推断、转换、扩展四大范式 → 多轮对话；原则适用于所有 LLM。
- 基础 LLM 会「续写」问题，指令调优 LLM 才会「回答」问题；日常实践默认用指令调优模型。
- 第一段代码是 get_completion 封装：temperature=0 保证稳定复现，消息结构是后续聊天机器人的地基；运行需自备 API Key。
