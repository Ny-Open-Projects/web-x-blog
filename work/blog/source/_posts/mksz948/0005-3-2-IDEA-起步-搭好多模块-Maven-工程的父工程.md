---
disableNunjucks: true
title: "IDEA 起步：搭好多模块 Maven 工程的父工程"
date: 2026-11-23 09:08:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# IDEA 起步：搭好多模块 Maven 工程的父工程

装好 JDK 和 Maven 只是备好了原料，这一课要在 IDEA 里把项目的「地基」浇筑出来：创建工程、绑对 JDK、接上正确的 Maven，最后清出一个干净的父工程。课程后续采用模块化开发，mcp-client（主服务）与 mcp-server（工具服务）都会挂在这个父工程下面。读完这篇，你能复现整个初始化流程，并理解其中最容易踩的两个坑：JDK 版本选错、IDEA 内置 Maven 报错。

## 新建项目：向导里的三个关键选择

IDEA 中点击 New Project，向导里有三处不能随手「下一步」的地方：

1. **构建工具选 Maven**。开发语言是 Java，构建工具用 Maven；熟悉 Gradle 的话用 Gradle 也可以，两者只是依赖管理的风格差异，课程统一用 Maven。
2. **JDK 必须选 21**。向导默认会选 1.8，这里务必改掉。Spring AI 及其依赖的很多包在 1.8 编译器下根本不可用，用错了后面会莫名报一堆找不到类的错误，且很难联想到是 JDK 版本的锅。
3. **项目坐标**。名称定为 `SpringAI-MCP-RAG-Dev`，坐标（groupId）建议改成自己的标识，课程里用的是 `com.itzixi`。选择好存放位置后点击 Create。

## Maven 设置：别用 IDEA 内置的那套

很多机器上 IDEA 新建 Maven 项目后右下角直接飘红报错，这是常见现象：IDEA 默认使用它自己捆绑的 Maven 和一套默认配置，版本与本地环境不一致时，依赖解析的结果就可能对不上，报错因此而来。解法是三步「对接」：

1. 打开 Settings，搜索 Maven（位于 Build, Execution, Deployment → Build Tools → Maven）；
2. **Maven home path**：点开右侧三点，指向本机安装的 Maven（如 3.9.0 / 3.9.2，小版本差异无妨，混用老版本也可以）；
3. **User settings file** 与 **Local repository**：分别指向 Maven 安装目录 `config` 下的 `settings.xml`，以及统一的本地仓库路径（默认 `~/.m2/repository`）。本地仓库建议所有项目共用同一个，避免每个工程各存一份 jar 包。

点击 Apply、OK，报错即消失。日常使用还有两个习惯值得养成：其一，改过 pom.xml 或 settings.xml 之后，点 Maven 工具窗口的刷新（Reload All Maven Projects），旧依赖不会自己更新；其二，依赖下载中断会在本地仓库留下 `*.lastUpdated` 残文件，Maven 会据此认为「已经试过了」而不再重试，删掉残文件再刷新就能重新下载。另外建议顺手把 Settings → Editor → File Encodings 全部设为 UTF-8，省掉中文注释与输出乱码的麻烦。

## Project Structure：SDK 和语言级别双双锁定 21

第二处易错点在项目结构里。File → Project Structure：

- **SDK**：有时默认落在 1.8 上，本机装有多个 JDK 时尤其容易选错，务必选择 21；
- **Language level**：默认是 SDK default，建议显式改成 21，让编译器严格按 JDK 21 的语言规范检查代码。

这两项的分工值得分清：SDK 是编译、运行实际使用的 JDK 本体，Language level 只是语法检查的口径，决定你能用多新的语言特性。

这两处与向导里的 JDK 选择是三道独立的闸门，任何一道没对齐，编译都可能出问题。改完 Apply、OK。

## 清理出干净的父工程

新建的工程自带 src 目录和默认包，但这个项目的定位是**父工程**：它不写业务代码，只负责统一管理模块、版本号和编译配置。所以直接把 src 及其下的包全部删除，保留一个「空壳」 Maven 工程。留着 src 也能构建，但删掉可以避免日后误把业务代码写进父模块，结构更干净。

```mermaid
flowchart TB
    P["SpringAI-MCP-RAG-Dev 父工程<br/>packaging 为 pom<br/>统一管理版本与编译配置"]
    P --> C["mcp-client 模块<br/>核心服务：大模型 / RAG / SSE"]
    P --> S["mcp-server 模块<br/>工具服务：MCP 工具聚合"]
```

这就是 Maven 多模块工程的经典形态：父工程坐标被子模块继承，公共配置只写一份。此刻 mcp-client、mcp-server 还不存在，会在后续章节按需创建并挂到 modules 里。

## pom.xml 与 mvn install：验证地基是否牢固

这一步产出的 pom.xml 就是父工程的全部家当（来源：课程课堂创建内容，与仓库最终父工程一致的结构）：

```xml
<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 http://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>

    <groupId>com.itzixi</groupId>
    <artifactId>SpringAI-MCP-RAG-Dev</artifactId>
    <version>1.0-SNAPSHOT</version>
    <packaging>pom</packaging>

    <properties>
        <maven.compiler.source>21</maven.compiler.source>
        <maven.compiler.target>21</maven.compiler.target>
        <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
    </properties>
</project>
```

三个要点：`packaging` 设为 `pom` 表示这是聚合/父工程，Maven 对它只做聚合与配置管理、不会尝试打包；如果误留默认的 `jar`，Maven 会尝试把它打成可执行包却找不到主类，白白报错。`compiler.source/target` 声明编译目标为 21，它和 IDEA 里的 SDK 设置互相印证，Maven 命令行构建时以这里为准。`1.0-SNAPSHOT` 的 SNAPSHOT 表示开发中的快照版本，内容随每次构建变化；等真正要发布时，再改成 `1.0.0` 这样的正式版本号。

验证方式是执行一次构建：打开右侧 Maven 工具窗口，展开 Lifecycle，双击 **install**。本机在 Docker 的 maven:3.9 + JDK 21 镜像中对上述 pom 实测，真实输出：

```text
[INFO] Installing .../pom.xml to .../com/itzixi/SpringAI-MCP-RAG-Dev/1.0-SNAPSHOT/SpringAI-MCP-RAG-Dev-1.0-SNAPSHOT.pom
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  9.809 s
```

`BUILD SUCCESS` 即地基合格。install 在 Maven 的生命周期里排在 package 之后，会把父工程的坐标安装进本地仓库，这样后续子模块引用父工程时才能被找到，所以这个按钮在后续开发中会高频使用。

最后看一眼课程仓库中父 pom 的最终形态（来源：SpringAI-MCP-RAG-Dev/pom.xml），它比初始版本多了两块：

```xml
    <packaging>pom</packaging>
    <modules>
        <module>mcp-client</module>
        <module>mcp-server</module>
    </modules>
```

以及继承 Spring Boot 的版本管理：

```xml
    <parent>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-parent</artifactId>
        <version>3.5.0</version>
        <relativePath/>
    </parent>
```

`<modules>` 把两个子模块挂进聚合构建；`spring-boot-starter-parent 3.5.0` 让所有 Spring Boot 相关依赖的版本由官方父 POM 统一裁决，不必逐个写版本号。pom 里还有一段被注释的阿里云镜像配置（`maven.aliyun.com/repository/public`）：当 spring-ai 相关依赖从中央仓库拉取缓慢或失败时，在 settings.xml 的 `<mirror>` 中启用它即可。

## 小结

- 新建向导三处关键：构建工具 Maven、JDK 锁 21（默认 1.8 会让 Spring AI 依赖不可用）、坐标 `com.itzixi:SpringAI-MCP-RAG-Dev:1.0-SNAPSHOT`。
- IDEA 内置 Maven 报错的标准解法：Maven home、settings.xml、本地仓库三项全部指向本机环境，全项目共用一个仓库。
- SDK 与 Language level 都要在 Project Structure 里显式设为 21，与 pom 的 compiler 属性三线一致。
- 父工程是空壳：删掉 src，packaging=pom，专职管理版本与模块聚合，后续挂载 mcp-client 与 mcp-server。
- 验证手段是 Maven Lifecycle 的 install，看到 BUILD SUCCESS 才算地基浇筑完成。
