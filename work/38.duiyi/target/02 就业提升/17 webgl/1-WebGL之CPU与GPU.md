# WebGL之CPU与GPU
> **合集**：数据可视化 ｜ **模块**：17 webgl ｜ **阅读**：约 5 分钟 ｜ **篇目**：1425 / 2037

**导语**：WebGL 第一课——理解 **CPU 与 GPU 的分工**：CPU 有少量强力计算单元（串行逻辑强），GPU 有海量轻量计算单元（并行渲染强）。WebGL 就是把图形计算交给 GPU。

## 本篇路线

- CPU 的三大单元
- 核数与并行计算的局限
- GPU 的海量并行单元
- 为什么图形渲染用 GPU

## 正文

### 一、CPU 的三大单元

CPU（中央处理器）内部有三个核心单元：

| 单元 | 职责 |
|---|---|
| 控制单元 | 程序流程管理 |
| 计算单元 | 执行计算（4 核 = 4 个计算单元） |
| 存储单元 | 数据暂存 |

### 二、核数的局限

"4 核/8 核"指计算单元数量。当程序有**远多于核数的计算任务**（比如五六七八个同时来），核不够用，多余的计算只能**排队等待**——CPU 擅长的是逻辑串行，不是海量并行。

### 三、GPU：海量轻量单元

GPU（图形处理器）与之相反：**成百上千个小计算单元**并行工作。每个单元能力弱，但数量巨大——图形渲染恰好是"海量像素各自独立计算"的场景，完美匹配。

### 四、为什么 WebGL 用 GPU

WebGL 的本质：把图形计算（顶点变换、像素着色）**写成程序交给 GPU 并行执行**——这就是着色器（Shader）的由来。理解 CPU/GPU 分工，是理解 WebGL 编程模型的第一步。

## 本篇要点

- CPU：少量强力单元，擅长逻辑与串行
- GPU：海量轻量单元，擅长大规模并行
- 图形渲染 = 海量像素独立计算 → 天然适合 GPU
- WebGL = 用代码指挥 GPU 的图形接口

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

Hello，欢迎来到对弈课堂，我是。 那，从今天这堂课开始，真正的进入到一个Web GL的学习。 那可能很多没有了解过Web GL？ 也有很多觉得这个Web GL这个词很陌生？
不要着急，我会一点的来熟悉它，来了解它。 那在真正的去，那我在真正的去这个Web GL之前，先来了解两个概念，一个是CPU，一个是GPU。 ，CPU是什么？ 它的一个全称是中央计算单元，那也称它为中央处理器？
那这个概念，可能很熟悉？ 经常会听到，经常会听到，就在你在买电脑的时候，经常会听到这个CPU是四核还是八核的？ 那这个四核八核到底代表什么？ 我不知道有没有了解过？
我不知道有没有了解过，但是我现在先来。 介绍一下，我就当都没有了解过，可以吧？ 介绍一下，那CPU当中，它是有几个单元的？ 它是有三个单元，比较主要的单元，一个是控制单元，一个是计算单元，还有个存储单元。
那这三个单元，它分别做了一个什么事儿？ 在控制单元里面，它会对的程序进行一个控流程控制。 那也就是说，程序代码它的一个流程管理是在控制它。 是在控制单元里面的，可以吧？
那，如果一些计算涉及到一些计算的，会在计算单元里面进行一些计算，可以吧？ 那如果，计算单元不足以，不足以就是，不对。 那如果程序里面有很多个计算，但的计算单元可以看到这块我只有四个？ 那我这块如果有五六七八个，它是不足以全部的同时进行一个计算？
那剩下那些计算怎么办？ 它会存储到的存储单元里面去，可以吧？ 它会啊存在这个暂存空间。 那可以发现，这样的话，如果我的一个页面里面啊有我要制作一个三D的一个绘图，那三D绘图的话，是不是每一个像素点，我都需要进行一个绘制？
每一个像素点它的一个颜色信息它都是不同的，那就需要进行一个计算？ 那这样的话，的一个页面可能有上百个、上千个像素点？ 那如果用这个CPU进行一个处理的话，计算处理的话，发现它会很慢？ 为什么会很慢？
就是因为CPU当中的这个计算单元它比较少？ 它最多，现在，比较最多的是不是就是八核的？ 最多的是不是听说的就是八核的？ 那。
这样的话会比较少？ 这个计算单元特别少，那成百上千个像素点进行一个计算的话，它是需要时间的？ 你同一时间只能计算四个？ 那样的话，我要等很长的时间，那这样的话用户体验特别不好？
而且效率会特别的低？ ，那这样的话，这样一来就出现了一个问题，这个性能上的一个问题？ 那为了解决这样的一个问题，计算机当中还有一个GPU，是图形处理器。 那在图形处理器里面，它的计算单元就是比较多的。
可以看一下，它计算单元一行会有很多个？ 会有很多，比这个CPU啊多的多太多了？ 多好好多倍？ 好多倍。
那的GPU它。 主要就是为了这个复杂的数学和几何计算而设计的，所以，GPU它主要的一个用处就是在图形处理方面，所以管它叫这个图形处理器，可以吧？ 那这个GPU呃，与现实生活当中啊比较熟悉的这个关键词是相对应的是什么？ 就是显卡。
GPU 它也叫显卡处理器，可以吧？ 那，在买电脑的时候，大我不知道有没有了解过？ 你在买买电脑的时候，都喜欢买那种显卡显存能力比较好的？ 那显存能力又是什么？
显存能力其实说的就是这个临时存储数据的一个能力。 那啊。 临时存储数据的能力，也就是这个临时存储数据这个大小，那一般到的是不是就是二百五十六兆的，或者是五百一十二兆的，还有一G、两G、四G的？ 那，比较大的缓缓存能力比较比较大的，是不是也就是一G、两G、四G的？
一G就已经算比较大的了。 那在缓存能力它越大，总体的图形运算能力就会越强的。 ，就会越强的。 那返回过头来再说一下这个CPU。
刚才我是不是还有个问题没有解决？ 就是在说CPU四核八核的时候，这个四核八核到底代表什么？ 它代表的就是这个CPU当中计算和计算单元的一个数量，能理解吧？ 它就是计算单元数量。
看我这个图，它是四个计算单元？ 那它就是四核的。 可以吧？ 它就是四核的。
那我为什么要讲这两个这两个词？ ，为什么要讲这两个处理器？ 就是因为即将要学到的这个Web GL，它是呃CPU与GPU结合的，是结合的。 那它俩怎么来结合？
它俩的一个结合其实就是我运用CPU和GPU的一些呃CC P U和GPU分别的一个优点，然后来。 实现的页面，能理解吧？ 来渲染的页面。 那这个过程到底是怎么样的？
后续下一小节再啊开始来啊来认识，可以吧？
## 然后再多说一句，就是这个CPU，之前所有啊写的这个啊代码，像JS代码，所有写的JS代码，它都是通过CPU进行一个处理的，可以吧？
那GPU如何的处理？ ，Web GL如何使用GPU来？ 进行图形处理？ ，下一小节，再来说，好吧？
本。

## 相关资料

- [WebGL编程指南.pdf](../../materials/frontend-webgl-master_frontend-webgl-master_WebGL%E7%BC%96%E7%A8%8B%E6%8C%87%E5%8D%97~80209e05.pdf)
- [webgl入门.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson1-%E6%A6%82%E5%BF%B5%E5%88%9D%E6%8E%A2_webgl%E5%85%A5%E9%97%A8~1c9f79e6.pptx)
- [webgl绘制2d图形.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson2-%E7%BB%98%E5%88%B6%E5%9B%BE%E5%BD%A2_webgl%E7%BB%98%E5%88%B62d%E5%9B%BE%E5%BD%A2~c88d8bce.pptx)
- [webgl-纹理.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson3-%E7%BA%B9%E7%90%86_lesson3-%E7%BA%B9%E7%90%86_webgl-%E7%BA%B9%E7%90%86~4261bbab.pptx)
- [webgl-纹理.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson3-%E7%BA%B9%E7%90%86_webgl-%E7%BA%B9%E7%90%86~1b79809b.pptx)
- [webgl-2d变换.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_webgl-2d%E5%8F%98%E6%8D%A2~6a99f530.pptx)
- [webgl-向量.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_webgl-%E5%90%91%E9%87%8F~bc244d69.pptx)
- [webgl-矩阵.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_webgl-%E7%9F%A9%E9%98%B5~87217e7c.pptx)
- [webgl-2d变换.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_webgl-2d%E5%8F%98%E6%8D%A2~899456f8.pptx)
- [webgl-2d变换.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_webgl-2d%E5%8F%98%E6%8D%A2~ac6d6d55.pptx)
- [webgl-向量.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_webgl-%E5%90%91%E9%87%8F~5146a3e5.pptx)
- [webgl-矩阵.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson4-%E5%9B%BE%E5%BD%A2%E5%8F%98%E6%8D%A2_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_webgl-%E7%9F%A9%E9%98%B5~24224796.pptx)
- [webgl-3d.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson5-%E7%AB%8B%E6%96%B9%E4%BD%93_lesson4-%E7%BB%98%E5%88%B6%E7%AB%8B%E6%96%B9%E4%BD%93_webgl-3d~5b713be2.pptx)
- [webgl-3d.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_lesson5-%E7%AB%8B%E6%96%B9%E4%BD%93_webgl-3d~5cd0e966.pptx)
- [webgl-3d.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_3d_webgl-3d~9c4d105a.pptx)
- [webgl绘制2d图形.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_lesson1_webgl%E7%BB%98%E5%88%B62d%E5%9B%BE%E5%BD%A2~c2d966c5.pptx)
- [webgl-2d变换.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_lesson2_webgl-2d%E5%8F%98%E6%8D%A2~209c58c5.pptx)
- [webgl-矩阵.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_lesson2_webgl-%E7%9F%A9%E9%98%B5~30ba0b37.pptx)
- [webgl-纹理.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_level-1_lesson3_webgl-%E7%BA%B9%E7%90%86~6cd13c74.pptx)
- [webgl-纹理.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_prev_3d_webgl-%E7%BA%B9%E7%90%86~451dd7ed.pptx)
- [webgl-3d.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_prev_lesson3_webgl-3d~51b91a3f.pptx)
- [webgl-1.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_prev_webgl-1~0a272da5.pptx)
- [webgl-动画.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_webgl-%E5%8A%A8%E7%94%BB~0d32c16e.pptx)
- [webgl-坐标系统.pptx](../../materials/frontend-webgl-master_frontend-webgl-master_webgl-%E5%9D%90%E6%A0%87%E7%B3%BB%E7%BB%9F~d0a1a528.pptx)

---

⬅️ 上一篇：[实现游戏类](../16%20TypeScript%E8%BF%9B%E9%98%B6/9.%20%E5%AE%9E%E7%8E%B0%E6%B8%B8%E6%88%8F%E7%B1%BB.md) ｜ 下一篇：[webGL之平面回顾](10-webGL%E4%B9%8B%E5%B9%B3%E9%9D%A2%E5%9B%9E%E9%A1%BE.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
