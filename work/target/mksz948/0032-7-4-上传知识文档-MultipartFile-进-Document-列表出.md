---
disableNunjucks: true
title: "上传知识文档：MultipartFile 进，Document 列表出"
date: 2026-11-23 10:02:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 上传知识文档：MultipartFile 进，Document 列表出

RAG 的第一段流程从「有资料」开始。这一节实现上传链路：前端表单选一个 txt 文档，POST 到 `/rag/uploadRagDoc`，后端用 Spring AI 的 `TextReader` 把它读成 Document 列表返回。看似简单的一步里有三个工程点值得展开：统一响应结构 `LeeResult` 的设计与通用状态码约定、`MultipartFile` 参数名的前后端对齐、`TextReader` 的自定义元数据如何携带「文件名」实现溯源。实测会把一份员工入职手册真实传进容器，拿到完整的 JSON 响应，并且它会顺手揭示一个重要事实：TextReader 把整个文件读成了一个 Document，这正是下一节必须做「文本切分」的原因。

## 一、统一响应结构：LeeResult

课程准备了一个通用的响应封装类 `LeeResult`（来源：课程源码 `com/itzixi/utils/LeeResult.java`）。先看核心骨架（字段、静态工厂与构造器）：

```java
public class LeeResult {

    // 响应业务状态
    private Integer status;

    // 响应消息
    private String msg;

    // 响应中的数据
    private Object data;

    private String ok;	// 不使用

    public static LeeResult build(Integer status, String msg, Object data) {
        return new LeeResult(status, msg, data);
    }

    public static LeeResult build(Integer status, String msg, Object data, String ok) {
        return new LeeResult(status, msg, data, ok);
    }

    public static LeeResult ok(Object data) {
        return new LeeResult(data);
    }

    public static LeeResult ok() {
        return new LeeResult(null);
    }

    public static LeeResult errorMsg(String msg) {
        return new LeeResult(500, msg, null);
    }

    public static LeeResult errorUserTicket(String msg) {
        return new LeeResult(557, msg, null);
    }

    public static LeeResult errorMap(Object data) {
        return new LeeResult(501, "error", data);
    }

    public static LeeResult errorTokenMsg(String msg) {
        return new LeeResult(502, msg, null);
    }

    public static LeeResult errorException(String msg) {
        return new LeeResult(555, msg, null);
    }

    public static LeeResult errorUserQQ(String msg) {
        return new LeeResult(556, msg, null);
    }

    public LeeResult() {

    }

    public LeeResult(Integer status, String msg, Object data) {
        this.status = status;
        this.msg = msg;
        this.data = data;
    }

    public LeeResult(Integer status, String msg, Object data, String ok) {
        this.status = status;
        this.msg = msg;
        this.data = data;
        this.ok = ok;
    }

    public LeeResult(Object data) {
        this.status = 200;
        this.msg = "OK";
        this.data = data;
    }

    public Boolean isOK() {
        return this.status == 200;
    }

    public Integer getStatus() {
        return status;
    }

    public void setStatus(Integer status) {
        this.status = status;
    }

    public String getMsg() {
        return msg;
    }

    public void setMsg(String msg) {
        this.msg = msg;
    }

    public Object getData() {
        return data;
    }

    public void setData(Object data) {
        this.data = data;
    }

    public String getOk() {
        return ok;
    }

    public void setOk(String ok) {
        this.ok = ok;
    }

}
```

设计意图一目了然：`status` 是业务状态码（200 成功、500 错误信息在 msg、501 bean 校验错误、502 token 出错、555/556/557 各类异常场景，编号可以按业务自定义），`msg` 是消息，`data` 是任意类型的数据载荷。`ok(data)` 静态工厂一步得到 `status=200、msg=OK、data=载荷` 的实例。这个结构是给所有前端形态（H5、iOS、安卓、公众号、小程序）共用的通用协议，前端拿到 JSON 后按 status 分支处理即可。

## 二、上传接口：MultipartFile 与前后端参数对齐

控制器新建 `RagController`（来源：课程源码 `com/itzixi/controller/RagController.java` 的上传部分）：

```java
package com.itzixi.controller;

import com.itzixi.service.DocumentService;
import com.itzixi.utils.LeeResult;
import jakarta.annotation.Resource;
import org.springframework.ai.document.Document;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("rag")
public class RagController {

    @Resource
    private DocumentService documentService;

    /**
     * 上传知识库文档
     */
    @PostMapping("/uploadRagDoc")
    public LeeResult uploadRagDoc(@RequestParam("file") MultipartFile file) {
        List<Document> documentList = documentService.loadText(
                file.getResource(), file.getOriginalFilename());
        return LeeResult.ok(documentList);
    }

}
```

两个对齐点。其一，前端表单里文件字段的 name 是 `file`，所以后端必须 `@RequestParam("file")`，改名就得两边一起改。其二，Spring AI 的文档读取器吃的不是 `MultipartFile` 本身，而是 Spring 的 `Resource` 抽象，所以用 `file.getResource()` 转换（这是 Spring 5.1 之后 `MultipartFile` 内置的适配方法，直接给出可被读取器消费的资源视图）；`file.getOriginalFilename()` 则作为溯源信息传给业务层。返回值 `LeeResult.ok(documentList)` 把 Document 列表直接放进 data。本节的目的是「看清读到了什么」，所以先原样返回。

前端对应的发送代码同样简洁（来源：课程前端工程上传逻辑，等价整理）：

```javascript
async function uploadDoc(file) {
  const form = new FormData();
  form.append('file', file);   // 字段名必须与后端 @RequestParam("file") 一致
  const resp = await fetch('/rag/uploadRagDoc', { method: 'POST', body: form });
  const result = await resp.json();
  if (result.status === 200) {
    console.log('上传知识库文档成功', result.data);
  }
}
```

`FormData` 会自动生成 multipart 的分隔边界，所以 fetch 里不用手动设置 Content-Type；浏览器把文件放进表单、后端 `MultipartFile` 接住，两端靠 `file` 这个名字对齐。

## 三、TextReader：把文件读成 Document

业务层接口与实现（来源：课程源码 `DocumentService.java` / `DocumentServiceImpl.java`，本节只到读取这一步，切分与入库是下一节的内容）：

```java
package com.itzixi.service;

import org.springframework.ai.document.Document;
import org.springframework.core.io.Resource;

import java.util.List;

public interface DocumentService {

    /**
     * @Description: 加载文档并且读取数据进行保存到知识库
     * @Author 风间影月
     * @param resource
     * @param fileName
     */
    public List<Document> loadText(Resource resource, String fileName);

}
```

```java
package com.itzixi.service.impl;

import com.itzixi.service.DocumentService;
import org.springframework.ai.document.Document;
import org.springframework.ai.reader.TextReader;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class DocumentServiceImpl implements DocumentService {

    @Override
    public List<Document> loadText(Resource resource, String fileName) {

        // 加载读取文档
        TextReader textReader = new TextReader(resource);
        textReader.getCustomMetadata().put("fileName", fileName);
        List<Document> documentList = textReader.get();

        System.out.println("documentList = " + documentList);

        return documentList;
    }

}
```

`TextReader` 是 Spring AI 的文本读取器：构造时传入 `Resource`，`get()` 产出 `List<Document>`。`getCustomMetadata()` 拿到的是自定义元数据字典，这里把文件名放进去，之后这份文档无论被切分、入库还是检索命中，都能从 metadata 里知道「这段内容来自哪个文件」。至于格式支持：txt 直接可读；PDF、Word 等格式走 pom 里 `spring-ai-tika-document-reader` 的解析体系（课程页面上传演示以 txt 为主，同时鼓励用 PDF/Word 做尝试）。

## 四、实测：一份员工入职手册的完整往返

验证环境与前两节一致：Redis Stack 容器（向量库配置已激活）、OpenAI 兼容 mock（embedding/对话协议），maven 容器打包、temurin:21 运行，容器均带 mksz948 命名、用完即删。测试文档是一份三段的「员工入职手册」（考勤/报销/机房管理，内容与 7-1 的玩具知识库同源）。用手工构造的 multipart/form-data 请求模拟浏览器上传，真实响应如下：

```json
{
  "status": 200,
  "msg": "OK",
  "data": [{
    "id": "c1bb4177-8ea6-4d52-98be-df7431a1f8b0",
    "text": "员工入职手册\n\n一、考勤制度\n员工入职满一年可享五天年假，入职满十年可享十天年假。年假需提前三个工作日在 OA 系统申请。\n\n二、报销制度\n员工出差后需在七天内提交发票完成报销审批，发票抬头须为公司全称，超期不予受理。\n\n三、机房管理\n进入机房需要工牌和公司管理员审批，门禁记录保存三个月，访客须全程陪同。\n",
    "metadata": {
      "charset": "UTF-8",
      "fileName": "staff-handbook.txt",
      "source": "staff-handbook.txt"
    },
    "score": null
  }],
  "ok": null
}
```

三个观察点。**其一，`data` 数组只有 1 个 Document**：TextReader 把整个 txt 文件读成一整个文档，三段制度连着换行结构完整保留在一个 `text` 字段里。这直接暴露了一个问题：按整文档入库的话，检索粒度就是「整份手册」，哪怕用户只问年假，命中的也是全文。这正是 7-5 节引入「自定义文本切分」的动机：把长文档按语义切成小块，检索才能精准。**其二，metadata 三件套**：`fileName` 是我们自己 put 进 customMetadata 的溯源信息；`charset: UTF-8` 和 `source` 是 TextReader 自动补充的。**其三，其余字段的含义**：`id` 是 UUID 形式的文档唯一标识，下一节入库后它会变成 Redis 里 `embedding:` 前缀的键；`score` 为 null 是因为它是检索打分字段——只有做相似度查询时才会有值，入库阶段还没有分数可言。后端控制台的 debug 日志也同步打印出了这份 `documentList`，与响应互证。

## 五、下一节预告

资料「读出来」只是半程。7-5 会引入文本切分器（默认的 `TokenTextSplitter` 与课程自定义的切分器），把整文档按规则切成适合检索的小块，再调用 `redisVectorStore.add()` 真正写入 7-3 建好的向量索引——那时 `embedding:` 前缀的键就会出现在 Redis 里。

## 小结

- `LeeResult` 是前后端通用协议：status（200/500/501/502/555... 可自定义）+ msg + data，`ok(data)` 静态工厂一步构造成功响应。
- 上传接口的三个对齐：前端 form 字段名 `file` ↔ `@RequestParam("file")`；`MultipartFile.getResource()` 转 Spring AI 需要的 Resource；原始文件名进业务层做溯源。
- `TextReader` 把整个 txt 读成一个 Document，`getCustomMetadata().put("fileName", ...)` 的自定义元数据会随文档走完入库、检索全程。
- 实测响应完整呈现了 Document 的 JSON 形态（id/text/metadata/score），整文档未切分的粒度问题随之显形——这是下一节「文本切分」的直接动机。
- PDF/Word 等格式经 Tika 体系解析，接口与流程不变。
