# 安装mysql并且修改默认密码
> **合集**：前端工程化 ｜ **模块**：12 服务器部署 ｜ **阅读**：约 6 分钟 ｜ **篇目**：1296 / 2037

**导语**：服务器三件套的最后一装——**MySQL**：添加源 → 安装（遇 yum 模块冲突先禁用）→ sudo 启动 → 找临时密码 → 登录改密。装完它，部署环境就齐了。

## 本篇路线

- 安装流程与报错预案
- 启动的 sudo 坑
- 临时密码获取与修改
- 三件套集齐

## 正文

### 一、添加源并安装

```bash
# ① 下载 MySQL 的 yum 源（命令已备好，粘贴执行）
# ② 安装
yum install mysql-community-server
```

**报错预案**：若报 `Unable to find a match mysql-community-server`——先禁用 yum 自带的 mysql 模块，再重新执行安装：

```bash
yum module disable mysql
```

安装体量约 2.6GB，耐心等待。

### 二、启动的 sudo 坑

```bash
systemctl start mysqld        # 可能报 service not found
sudo systemctl start mysqld   # 加 sudo 提权后正常启动
```

教程命令里少了 `sudo` 导致启动失败——**Linux 上服务管理命令通常需要特权**，遇到 not found 先想想权限。

### 三、临时密码与修改

MySQL 安装完会自动生成 root 的**临时密码**：

```bash
grep "temporary password" /var/log/mysqld.log   # 找到临时密码
mysql -u root -p                                 # 用临时密码登录
ALTER USER 'root'@'localhost' IDENTIFIED BY '新密码';   # 修改密码
quit                                             # 退出
```

### 四、三件套集齐

至此 **Nginx + Node.js(+PM2) + MySQL** 全部就位——部署的前置环境完备，下一步就是上传网站资源、正式对外提供服务。

## 本篇要点

- 安装报"找不到匹配" → 先禁用 yum 的 mysql 模块再装
- 服务启动要 sudo 提权
- 临时密码在日志里，登录后第一时间改密
- 环境三件套集齐，部署进入资源上传阶段

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好的，已经完成了 Nix 的安装，并且，也完成了 Node.js 的安装。 还安装了一个 PM2，就是 Node.js 的进程管理工具。 那么接下来就差最后一个东西没安装了，就是 My Circle 。 那么，要安装 My Circle 其实特别简单，就是按照我下面列的这个命令一条去执行，就 OK 了。
所以，首先先要执行第一条去下载源，下载它的源。 所以，打开控制台，当然先要连接到服务器，SSH root。
 At this what? I love fe. dot com. If you connected, you don't need to connect again. Good connection came up. Ah, the shortcut is very convenient. Ah, then we directly paste the command刚才. Good, it has been installed. Ah, it has been downloaded. Downloaded after we install it. Ah, here, because I have already installed it before, it directly displays complete. If you display complete, it means the installation is successful. Of course, you may need to enter a y, that is. 选择 Yes，让它安装。
## 然后最后一步，就是去安装这个 MySQL
OK，回车。 ，会发现这边呢报了一个错误，叫 Error: Unable to find a match MySQL Community Server。 那么这个时候，这边也跟做好准备了。 如果上面这一步你报错了，你先去执行一下这个，先去执行一下这个语句，就是先把 Yum 本身的这个 MySQL 它禁用掉，这模块给它禁用掉，然后敲个 Y。
## 然后？
## 接下来再重新执行上面的这一步，再重新执行这一步那这个时候，它就找到了，正常找到了
刚才是找不到，现在找到了。 好的，等它进行安装，等它进行安装那这边，把这个注释补上，就执行下面的语句之后，之后再次。 执行一下上面的安装 My Circle 的语句，OK，所以这个要注意。 比如说执行过程当中可能会报个错，报个错之后，不要慌，不要慌，就等它，就把这个语句执行完毕之后，再重新去安装它就好了。
现在就等它安装好，这个稍微有点慢，稍微有点慢，因为 My Circle 有点大，你会发现它刚才呢就是这边提示你就 installed size 二点六个 G，所以它要安装二点六个 G 的东西。 ，有点慢，稍等一下。 ，这边视频我就暂时不暂停了，就看着它继续往后过吧。 那这个安装完之后，其实再就是启动 my circle 和去修改 my circle 的这个默认命令、默默认密码，其实就很简单。
my circle 就完成了，所以就是稍等一下的，咱装好之后，把密码一改，这个 my circle 就装好了。 这样吧，我还是要不把它暂停了，我把它暂停了吧，暂停一下。 好的，那这边我已经安装好了，已经安装好了。 我的视频继续，装好之后，接下来需要去把 my circle 先给它启动了，所以这条命令是用来启动 my circle 的，直接粘贴进来。
my circle d service not found，my circle d service not found，看一下，my circle d。 sudo systemctl start mycircled. 好了，稍等一下啊现在已经启动了。 就刚才少了一个sudo这个命令，这是加特权的，就是加权的。 那这边，把这个命令改一下，加上一个sudo，sudo。
Okay. Good. So now, my circle has been started. Then, next, we need to find the default password of my circle. Find the default password. Where to find it? Directly through this command, and then open it to see. You will find that now it is telling you a temporary password is generated for this root. Because it helps you generate such a temporary password. Okay, hold C. Okay, next, we go to log in to the MySQL database and connect to it. My circle, my circle. Bar什么呢? U root,然后呢? Bar p, OK.然后呢?
回车。
## 然后接下来它要输密码，你就把刚才上面这个密码，给它粘进来，回车现在MySQL数据库连上了
那么连上之后？ 直接修改原来的密码，用这条命令，回车那么现在？ 数据库密码就被修改成了度一六度一。 所以My Circle呢到现在也就装完了。
所以这里面呢出了一个小问题就是。 在启动这个服务的时候，要注意要加上一个 sudo 。 我这个命令已经改过了，所以直接执行是没问题的那现在，数据库已经安装好了，并且，的密码也修改完成了。 那这边我需要把 MySQL 退出，MySQL 退出，需要用 quit 命令啊那现在 MySQL 已经退出来了，bye 啊那么到现在为止，的 Node 和 MySQL 还有 Nginx 都已经装好了。
那么接下来就是要开始去部署的网站了先把这个视频停一下，下个视频里面教一步步去把网站部署好。

## 技术图示

![2019-12-02-10-57-23.png](../../assets/img/32bb3f900c75.jpg.jpg)

*2019-12-02-10-57-23.png*

![2019-12-02-10-59-43.png](../../assets/img/a37892533c8e.jpg.jpg)

*2019-12-02-10-59-43.png*

## 相关资料

- [笔记.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-module-particular-master_frontend-module-particular-master_2.%20CommonJS_2-1.%20%E5%AE%89%E8%A3%85nodejs_%E7%AC%94%E8%AE%B0~17047962.md)

---

⬅️ 上一篇：[nodejs进程管理工具安装和说明](17-nodejs%E8%BF%9B%E7%A8%8B%E7%AE%A1%E7%90%86%E5%B7%A5%E5%85%B7%E5%AE%89%E8%A3%85%E5%92%8C%E8%AF%B4%E6%98%8E.md) ｜ 下一篇：[打包vue项目并上传到服务器](19-%E6%89%93%E5%8C%85vue%E9%A1%B9%E7%9B%AE%E5%B9%B6%E4%B8%8A%E4%BC%A0%E5%88%B0%E6%9C%8D%E5%8A%A1%E5%99%A8.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/engineering.md)
