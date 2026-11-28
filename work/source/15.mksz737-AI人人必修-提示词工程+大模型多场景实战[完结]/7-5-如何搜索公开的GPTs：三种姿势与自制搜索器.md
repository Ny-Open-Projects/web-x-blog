# 如何搜索公开的 GPTs：三种姿势，外加一个自己调教的搜索器

授人以鱼，不如授人以渔。比「给你十个好用的 Prompt」更有价值的，是教会你随时找到需要的东西——这一节讲的就是怎么找到别人已经建好的公开 GPTs。围绕「前端开发」「数据分析」这类主题，有三种由易到难的搜索姿势，最后还有一种「用 GPT 搜 GPT」的玩法：自己调教一个 GPTs 搜索器。

## 方案一：第三方聚合站

如果你是 ChatGPT Plus 用户，除了创建自己的 GPT，也可以直接用别人创建好的。最先可以想到的是第三方聚合站，比如 GPTs App 这类网站：在站内输入主题词（如 Web Development），就能列出大量别人创建好的 GPT，点开即可试用。优点是直观，缺点是站点质量参差、收录更新慢。

## 方案二：搜索引擎的 site 语法

第二种方法更通用——用搜索引擎直接搜公开 GPT 的页面。所有公开分享的 GPT 都挂在 ChatGPT 的 `/g` 路径下，于是在 Bing 或谷歌里用前缀限定：

```text
site:chat.openai.com/g front end development
site:chat.openai.com/g web development
```

搜索结果里出现的，就是被搜索引擎收录的、别人训练好的公开 GPT，效果和聚合站搜出来的一致。主题词可以随意换：数据分析、CSS、React、Vue……换关键词就能搜不同方向的 GPTs。

## 方案三：GPT Shopkeeper，用 GPT 搜 GPT

第三种是懒人必备：有一个叫 **GPT Shopkeeper** 的 GPT，专门帮你搜公开 GPTs。用法是直接告诉它方向，比如输入「front end」，它就开始干活：

1. 根据主题自动生成一批搜索关键词——例如 front end development GPT assistant、GPT for web development help、HTML CSS JavaScript GPT tool、GPT coding tutor 等；
2. 请求联网，按这些关键词（英文和中文两种语言都生成）循环搜索 ChatGPT 站内的公开 GPT；
3. 从结果中挑出排名靠前、描述（description）准确的那批，附上 source 链接输出。

点击 source 就能跳转到对应的公开 GPT 页面——课程演示里搜出了 Front-End Mentor、React Dev Helper、Interactive Web Dev Assistant、Tailwind Pro、Front-End Engineering Mentor 等一长串前端方向的助手，直接就能向它们提问 HTML/CSS、React 状态管理、项目工程化这类问题。

要提醒的是**链接时效性**：搜索结果里相当一部分链接可能已失效，或对方没有把 GPT 设为公开。遇到失效的，就退回方案二，自己在 New Bing 或谷歌里用关键词重新搜一次（比如搜 front end mentor 配合 site 语法）。另外，也可以直接在搜索引擎里搜「GPT search」或「GPTs search」，能找到更多这类别人做的 GPTs 搜索工具。

这三种方案的关系如下：

```mermaid
flowchart LR
    A[想找某个方向的公开GPTs] --> B[方案一: 聚合站 直接浏览试用]
    A --> C[方案二: site:chat.openai.com/g 主题词]
    A --> D[方案三: GPT Shopkeeper 自动生成关键词联网搜索]
    C --> E[输出: 排名靠前且描述准确的GPT列表]
    D --> E
    E --> F{链接可用?}
    F -->|失效或未公开| C
    F -->|可用| G[打开试用 收藏长期使用]
```

## 进阶：调教一个自己的 GPTs 搜索器

方案三的原理并不神秘，完全可以照着做一个自己的版本，顺便练一遍「调教 GPT」的完整过程。

第一步，把搜索流程用文字完整描述给 GPT Builder：拿到主题词后生成哪些关键词、用什么搜索引擎、按什么结构搜索 `site:chat.openai.com/g`、输出什么格式的结果。发送后它就开始构建，但**第一版的结果通常与预期不一致**——这时不要推倒重来，而是明确指出哪里做得不好、需要怎么调整，让它在这个版本的基础上继续改。每一次反馈都是一次迭代，这本身就是上一节说的「微调」过程。

迭代到位后，这个自制搜索器的能力相当完整：发送一个主题词（如「数据分析」），它就生成一批中英文关键词，按 New Bing 的搜索结构依次检索公开 GPTs，最终**每个关键词输出十个相关结果**，全部来自 ChatGPT 上的公开 GPT。再比如发送「为前端开发生成关键词并搜索」，它会先用浏览检索，生成一批关键词——这些词有时贴合度一般，会往前端开发的某个专业方向扩展——然后搜 `chat.openai.com`，输出的清单里 JavaScript 方向、Vue 方向的 GPT 工具都能直接点链接跳转使用。

课程给这个自制搜索器的定位是个小福利，但真正想强调的是那个过程：**先描述流程，再反馈缺陷，持续小步迭代**。这套方法不止能做搜索器，任何「流程明确、结果可验证」的任务都可以照此调教出一个专属 GPT。

## 小结

- 找公开 GPTs 的三种姿势：聚合站（GPTs App 类）、搜索引擎 site 语法（`site:chat.openai.com/g` + 主题词）、GPT Shopkeeper 自动搜索。
- 用 GPT 搜 GPT 的核心逻辑：主题词 → 自动生成中英文关键词 → 循环搜索站内公开 GPT → 按排名与描述质量筛选输出。
- 搜到的链接可能失效或未公开，失效就退回 site 语法手动重搜；也可搜「GPTs search」找更多同类工具。
- 自制搜索器 = 把流程写成 Instructions + 反馈式迭代；每个关键词稳定产出约十个公开 GPTs。
- 这一课的方法论比工具本身更值钱：流程明确、结果可验证的任务，都能用同样的方式调教出专属助手。
