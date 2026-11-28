# -*- coding: utf-8 -*-
"""大模型推理三步骤玩具版：分词 -> 模型生成 -> 逆分词（纯标准库，模拟）。

对应真实模型文件的四个组成部分（以千问2为例）：
参数文件（这里用 bigram 统计模拟）、分词信息、词表、模型配置。
UNK 演示：词表外的字符如何被分词器处理。真实大模型由数百亿参数网络完成
预测，本例显式声明为玩具模拟。
"""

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
