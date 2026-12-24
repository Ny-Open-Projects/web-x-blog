# -*- coding: utf-8 -*-
"""「全量塞长上下文」vs「RAG 检索」的成本对比（纯标准库算术演示）。

所有参数均为演示用假设值（文档数、token 数、单价），已在文中声明；
计算逻辑本身可直接复现：把参数替换成真实项目数据即可。
"""

KB_DOCS = 500           # 企业知识库文档数（假设）
DOC_TOKENS = 2000       # 每份文档平均 token 数（假设）
RAG_TOP_K = 3           # RAG 每次检索返回的文档数（假设）
QUESTION_TOKENS = 50    # 每次提问的 token 数（假设）
DAILY_QUESTIONS = 1000  # 每天提问次数（假设）
PRICE_PER_M = 8.0       # 假设 API 输入价格：8 元 / 百万 token

kb_tokens = KB_DOCS * DOC_TOKENS
direct_per_q = kb_tokens + QUESTION_TOKENS   # 方案一：每次提问携带全量知识库
rag_per_q = RAG_TOP_K * DOC_TOKENS + QUESTION_TOKENS  # 方案二：只带 Top-K 片段

direct_day_tokens = direct_per_q * DAILY_QUESTIONS
rag_day_tokens = rag_per_q * DAILY_QUESTIONS

direct_day_cost = direct_day_tokens / 1e6 * PRICE_PER_M
rag_day_cost = rag_day_tokens / 1e6 * PRICE_PER_M

print("知识库总量：%d 份文档 x %d token = %s token" % (KB_DOCS, DOC_TOKENS, format(kb_tokens, ",")))
print()
print("每次提问的输入 token：")
print("  方案一 全量长上下文：%s token" % format(direct_per_q, ","))
print("  方案二 RAG Top-3   ：%s token" % format(rag_per_q, ","))
print("  倍数：%.0f 倍" % (direct_per_q / rag_per_q))
print()
print("每天 %s 次提问的输入 token：" % format(DAILY_QUESTIONS, ","))
print("  方案一：%s token/天" % format(direct_day_tokens, ","))
print("  方案二：%s token/天" % format(rag_day_tokens, ","))
print()
print("按假设单价 %.1f 元/百万 token 计算的每天输入成本：" % PRICE_PER_M)
print("  方案一：%.1f 元/天" % direct_day_cost)
print("  方案二：%.1f 元/天" % rag_day_cost)
print("  方案一是方案二的 %.0f 倍" % (direct_day_cost / rag_day_cost))
