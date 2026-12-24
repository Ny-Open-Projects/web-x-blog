# 安装node.js
> **合集**：前端工程化 ｜ **模块**：12 服务器部署 ｜ **阅读**：约 1 分钟 ｜ **篇目**：1294 / 2037

**导语**：服务器装完 Nginx 后的第二步：安装 Node.js。流程三步——添加软件源、包管理器安装、`node -v` 验证版本。

## 本篇路线

- 添加源（与 Nginx 的源不同，直接复制粘贴即可）
- yarn install 安装
- node -v 验证

## 正文

### 一、添加源

Node.js 需要先添加它自己的软件源（与安装 Nginx 时的源不同），命令已备好，复制粘贴进控制台回车执行即可。

### 二、安装

```bash
yarn install nodejs -y
```

`yarn install` 与 `npm install` 类似；`-y` 表示对所有确认项默认回答 yes，一路自动完成。

### 三、验证

```bash
node -v
# v14.15.1 —— 输出版本号即安装成功
```

安装 Node.js 就这三步：**添加源 → 安装 → `node -v` 验证**。装好它，服务器端就具备了运行接口服务（业务逻辑代码）的环境，配合数据库即可对外提供数据接口。

## 本篇要点

- Node.js 的源与 Nginx 的源不同，注意区分
- `-y` 参数省去交互确认
- `node -v` 是安装成功的最终判据

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好的，那刚才已经安装好了这个 Nix，所以接下来安装 Node.js，同样呢也是通过这边的这些个命令，我已经给它写好了，直接去做安装就行了。 那么安装 Node.js 的时候，首先第一步需要去做什么？ 还是要去添加一个源？ 那么这个添加源的方式跟上面不不太一样了，直接复制粘贴就可以了。
## 然后打开的这个控制台，然后，Ctrl V，回车它正在安装，稍等一下啊那现在已经 OK 了，已经 OK 之后，接下来，就可以通过这条命令 yarn install ，install 就是跟 npm install 类似的啊
## 然后杠 y 就是默认一切全都 y 啊
## 然后，看着 v，然后回车，然后它就帮开始去安装这个 node.js 了稍等一下啊
好的，现在 Node.js 已经装好了。 装好之后，可以测试一下 Node.js 有没有装好，直接在这里面敲一个 Node v，你会发现现在已经装好了一个版本是十四点十五点一的这么一个 Node.js。 所以，安装 Node.js 特别简单，只需要先添加源，然后，接下来呢去安装 Node.js，最后呢通过 Node Node v 来测试就 OK 了。 OK，好，那 Node.js 安装呢特别简单，就在这儿。

## 相关资料

- [JWT原理详解.md](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_JWT%E5%8E%9F%E7%90%86%E8%AF%A6%E8%A7%A3~6c5e3e0a.md)
- [readme.md](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_client_readme~296efa13.md)
- [readme.md](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_readme~70ad299e.md)
- [launch.json](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_.vscode_launch~f5a4c3d7.json)
- [nodemon.json](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_nodemon~e9105512.json)
- [package-lock.json](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_package-lock~4eac140b.json)
- [package.json](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_package~2a87debb.json)
- 1. 初识Node.js环境与实战应用.mp4（音视频，未随站发布）
- 2. mongodb持久化数据.mp4（音视频，未随站发布）
- 3. Express搭建服务器开发.mp4（音视频，未随站发布）
- 4. 中间件增强Express功能.mp4（音视频，未随站发布）
- 5. cookie保持状态与企业级应用.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[安装nginx并配置防火墙规则](15-%E5%AE%89%E8%A3%85nginx%E5%B9%B6%E9%85%8D%E7%BD%AE%E9%98%B2%E7%81%AB%E5%A2%99%E8%A7%84%E5%88%99.md) ｜ 下一篇：[nodejs进程管理工具安装和说明](17-nodejs%E8%BF%9B%E7%A8%8B%E7%AE%A1%E7%90%86%E5%B7%A5%E5%85%B7%E5%AE%89%E8%A3%85%E5%92%8C%E8%AF%B4%E6%98%8E.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/engineering.md)
