---
disableNunjucks: true
title: "文件上传"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# 文件上传
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 34 分钟 ｜ **篇目**：1752 / 2037


# 文件上传：消息格式与原生 JS 实现

以前做文件上传都是用现成的库或框架组件，功能是实现了，但到了公司会遇到千奇百怪的上传场景。要应付所有场景，必须搞懂**文件上传到底发生了什么、消息长什么样**。本篇聊底层：消息格式 + 原生 JS 实现。

## 一、上传的消息格式

HTTP 协议**并没有规定**文件上传必须用什么消息格式，`multipart/form-data` 是实践中形成的共识——因为上传的数据量大，这种格式适合分割数据。

请求用 POST（别的也能做，只是惯例用 POST），请求行的路径是接口文档给的统一上传接口。关键在请求头和请求体：

- 请求头声明 `Content-Type: multipart/form-data; boundary=----WebKitFormBoundaryxxxx`；
- **boundary（定界符）**是浏览器自动生成的随机字符串，用来**分割请求体**；
- 请求体被定界符切成一个个区域，每个区域就是一个数据块，本质还是键值对：

```
------WebKitFormBoundaryxxxx
Content-Disposition: form-data; name="username"

用户名
------WebKitFormBoundaryxxxx
Content-Disposition: form-data; name="password"

密码
------WebKitFormBoundaryxxxx
Content-Disposition: form-data; name="file"; filename="小仙女儿.png"
Content-Type: image/jpeg

（文件的二进制数据）
------WebKitFormBoundaryxxxx--
```

要点：

1. 普通数据（账号、密码）也能放这种格式里，只是太啰嗦，普通提交用 application/json 更省；
2. **文件字段名由接口文档规定**（示例里是 file 或 avatar），不能瞎写；
3. 文件的值就是**二进制数据**；
4. 文件区域还带两个额外信息：**filename**（文件在客户端的名字，供服务器参考）和 **Content-Type**（文件的 MIME 类型）；
5. **服务器不会直接用客户端的文件名保存**——张三李四都传"小仙女儿.png"就冲突了，服务器会重新生成唯一名字（这个改名逻辑是服务器端的事）。

## 二、用 Postman 走一遍完整流程

启动示例后端服务器（8000 端口）。测试接口完全可以脱离浏览器——任何软件都能发 HTTP 请求。Postman 按接口文档来：

1. 方法 POST，路径 `http://localhost:8000/api/uploader`；
2. Body 选 **form-data**（除非文档特别说明用 JSON——那就要把文件 base64 编码后当字符串放 JSON 里，遇到过但少见）；
3. 加一行键值对：key 按文档写 `file`，类型切到 File，选择本地文件；
4. 注意文档里的**尺寸限制**（不超过 1 兆）和**支持的后缀名**，不满足会失败。

发送成功，服务器响应 JSON：`code: 0` 表示无错误，`data` 里给出**文件的访问路径**——注意路径里的文件名已经变成一长串随机字符串，就是为了避免重名，浏览器可以直接访问这个地址看到图片。故意传个 1.5 兆的文件或不受支持的后缀，会收到"文件大小超过限制""无效的文件类型"这样的错误。

在 Postman 里查看原始报文可以验证：Content-Type 带 boundary，文件二进制数据夹在两个定界符之间——和第一部分讲的一模一样。

## 三、常见的页面交互模式

现在页面上传的典型流程：

1. 填账号密码，点"上传头像"按钮弹文件选择框，**选完文件的这一刻就发 AJAX 把文件传到服务器**（不是最后提交时才传）；
2. 服务器响应文件访问地址，浏览器拿到地址后**立刻生成 img 元素显示出来**；
3. 最后点"提交注册"——**这一步和上传无关**，只是把账号、密码和之前拿到的文件地址一起提交，服务器记录"这个用户的头像是这个地址"。

## 四、原生 JS 实现

**弹文件选择框**：用 `<input type="file">` 可以弹出选择框，但它在不同操作系统上长相不一样，体验差。做法是自己做一个统一样式的按钮，把 input 隐藏，点按钮时**程序化地"替它点一下"**：

```js
const doms = {
  username: document.querySelector('#username'),
  password: document.querySelector('#password'),
  fileUploader: document.querySelector('#fileUploader'),
  submit: document.querySelector('#submit'),
  avatar: document.querySelector('#avatar'),
};
doms.upload.addEventListener('click', () => {
  doms.fileUploader.click();   // 隐藏的 input 被触发，弹出选择框
});
```

**选择完成后立刻上传**：监听 input 的 **change 事件**——选择的文件变了就触发。上传用浏览器提供的 **FormData**，它就是 multipart/form-data 的对象化表示：

```js
doms.fileUploader.addEventListener('change', async (e) => {
  // 前端预校验（见下文），通过后再上传
  const fd = new FormData();
  fd.append('file', doms.fileUploader.files[0]);  // append(键名, 值)
  const resp = await fetch('http://localhost:8000/api/uploader', {
    method: 'POST',
    body: fd,   // 不用写 Content-Type，浏览器发现是 FormData 会自动设置格式和 boundary
  });
  const result = await resp.json();
  doms.avatar.src = result.data;   // 用响应的文件地址显示图片
});
```

`append` 的键名必须按接口文档写。`files` 是一个数组（input 允许多选），这里取第一个。**不要手动设置 Content-Type**——body 给了 FormData，浏览器自动生成完整的消息格式，boundary 也是自动的。

**最后提交注册**：和上传无关的普通 POST，`Content-Type` 用 application/json：

```js
doms.submit.addEventListener('click', async () => {
  // 提交前先做基本校验（见下文）
  await fetch('http://localhost:8000/api/user/reg', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      username: doms.username.value,
      password: doms.password.value,
      avatar: doms.avatar.src,   // 之前响应的文件地址
    }),
  });
});
```

## 五、为什么前端也要验证

服务器**绝对会**验证文件尺寸和后缀——不是不信任前端开发者，而是 HTTP 请求谁都能发（比如 Postman 直接发），服务器不能假定请求是合规的。

那前端为什么还要再验证一遍？两个原因：**减少服务器压力**、**提高用户体验**。明显的错误（文件没选、尺寸超了、后缀不对、账号密码没填）在前端直接拦下，不用白白跑一趟服务器再等结果。验证的数据都在 `fileUploader.files` 里：数组长度为 0 说明没选文件；每个文件对象上有 **name**（名字，可取后缀）、**size**（字节，1024 进制换算 KB/兆）、**type**（MIME 类型）、**lastModified**（修改时间戳），够前端做全套预校验了。

**一句话总结**：文件上传的本质就是向服务器发一个 multipart/form-data 格式的消息；什么时候发、在什么操作后发，具体情况具体分析。抓住本质，所有上传场景都能拆解处理。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好了，本篇呢来聊一聊这个文件上传。 其实之前也做过这个文件上传？ 只不过之前做的时候，是利用一些现成的库，或者是框架里边的一些组件来做的。 其实它的文件上传的功能，都已经给你实现好了，你只需要按部就班的去使用就行了。
这样做，其实还不够，因为你以后到了公司里边，它的文件上传的场景啊是千奇百怪的。 所以说，呢要能够应付各种文件上传的场景，就必须要知道文件上传它到底发生了什么事儿，它的消息传输是什么样子的，那么才能够在不同的场景里边，根据学过的原理，然后去分开来处理。 所以本篇，聊的文件上传，聊的是比较底层的，聊的是它的消息格式，聊的是用原生的 JS 如何实现文件上传。 这一点，你只要学会了，你就可以通过这些原理。
解决所有的文件上传的场景了来聊一聊。
首先是文件上传的消息格式，因为知道，无论是你提交一个表单，还是你要做文件上传，无非就是一堆一一堆数据跑到了服务器了？
无非就是这么一件事儿。 那么这件事儿，文件上传，其实也就是一个数据提交，无非呢就是数据量大一点。 其实，HTTP协议，它并没有要求说，你文件上传必须要用什么样的消息格式，它完全没有要求。 他觉得是一样的？
有啥区别？ 只是，在平时的开发实践当中，人们呢逐渐形成了一种共识，觉得呢这个文件上传，既然是大的数据量，里边有一些问题，需要处理，所以说，它规定了一种比较，都比较认可的这么一种消息格式，但不是说一定的。 下面分析这个消息格式，就这么一坨，看到么很乱？ 这个消息格式其实它一点都不乱，非常的清晰。
来看一下，这里边呢其实表达了不少的东西。 一个是，文件上传通常使用 POST 的请求。 那别的请求能不能做？ 也能做，只不过呢通常使用 POST 请求。
然后这里写的是啥？
这里都是详请求行。 请求行里边这一部分就写的是上传地址。 那么这个上传地址，一般来说接口文档会告诉你。 比方说这里一个接口示例，这里一个统一上传接口。
就是上传文件的接口，那么它会告诉你上传的路径在这儿，你就用这个路径请求这个路径来进行上传继续看，然后，协议，这个协议版本，然后一些请求头这些都一样。 下面看这个，因为是 post 上传，post 请求，所以说一定必不可少的有什么消息体？ 请求体。 那么请求体，通过这个字段来告诉服务器我的请求体的格式。
通常使用的格式是啥？ 通常使用的格式是这个。 application json？ 这是常见的一个消息体的格式。
那么文件上传这一块，通常使用另外一种格式，叫做 multipart form data。 ，form data 就是表单数据，multipart呢就是多个表单数据，就这么个意思。 下面看这一坨，这一坨是啥？ 这一坨呢表示的是一个边界，叫做定界符，定界符。
它表示一个边界，这一块呢是一个随机生成的一个字符串，是浏览器自动生成的，都不用管。 那么这个到底有什么用的？
接下来下面分析它的消息体的格式，这是请求体
你会发现，请求体里边它的格式呢跟那个 application JSON 它就完全不一样了。 它的格式是这样子的，它会使用你这里约定好的定界符把这个请求体呢进行分割。 你看这两个定界符一分割，分割出来就是这么一块区域。
然后，这两个边界服役分割出来就是这么一个区域，然后这两个边界服役分割出来就是这么一个区域？
它把要上传就是要提交的数据呢放到这些区域里边，这第一个数据，第二个数据，第三个数据。 那么每一个数据是啥？ 其实每一个数据，它还是一个键值对。 你看， application 不就是键值对吗？
那这一块其实还是键值对。 你看一下，怎么就是一个键值对？ 你看这，这前边的东西呢是固定的。 就是说，表示内容区域是一个 form data，是一个表单数据，这个都是固定写法。
下面看这个，这就是键，它的键的名字呢叫做 password，啊密码，键的值呢在这儿，换一行在这儿，然后它就也是键对键和值。 你看这儿，用户名键和值，所以说通过这个例子，你可以看到它的消息里边其实文件上传的时候，它也可以放普通数据的，没有任何问题的。 这个。 也就说，这个，它不仅仅可以用于文件上传，放放普通数据也可以。
只不过它放普通数据有点太啰嗦了？ ，写了一大堆，就写了个键值对。 那我还不如用那个 application 节省。 不过这种格式，它是比比较适合使用文件上传的。
那么文件上传里边，要传文件，那么传文件其实传的是啥？ 传的是文件的二进制数据。 那么它怎么放的？ 它这样放的，你看，这一部分就是文件数据。
前面是固定的？ 它的键是什么？ avatar 表示我是一个头像。 那么这个，是由接口文档来规定的。
就这里键是什么名字，由接口文档来规定？ 这个应该能体会到吧？ 比如你提交的时候，Post提交的时候，交易体里边放哪些数据，是不是接口文档里边都有规定？ 你看这个接口示例里边，他告诉你字段名是 file，那么如果说接口文档这样写的话，那你这边就要写个 file，这就要写成 file，懂我的意思吧？
这就是这个字段的意思，这键的名字，那它的值，就在这儿。 值是啥？ 值就是文件的二进制数据，这里就没法写了，一大堆，那就非常大了。 文件的数据要比普通的一些文本数据要大了太多了，总之二进制数据它就会放放这儿。
然后你会发现在文件这一块区域，除了键值对之外，除了这个和键和值之外，它还放了一些别的信息，比方像这个 file name，这个表示什么意思？
表示这个文件啊在客户端的名字，这个东西也会提交到服务器，让服务器作为参考。 一般来说，服务器不会直接使用你这个名字来保存文件。 你的文件，你的文件是写的是那个小仙女儿，小仙女儿。
然后，你把它发到服务器了，发到服务器，服务器能，服务器能不能用这个小仙女儿？
肯定是不行的。 为什么？ 你想想为什么？ 为啥？
如果说张三的系统里边有一个文件叫小仙女儿，李四的系统里边也有一个文件叫小仙女儿。 如果说服务器用这个客户端的名字的话，那么都存到服务器是不是造成文件名的冲突？ 所以服务器呢一般会把这个文件的名字重新给你改一下保存，改成一个唯一的名字。 当然，这个改名字呢其实有很多东西可以聊的，不过这是服务器端的事，跟你没有什么关系。
总之，他会给你重新生成一个名字。 这里顺便说一句，好，这是这个文件名，他会给你提供一些额外的信息。 除了键值对之外，他会给你提供一些额外的信息，比如这是服客户端的文件名字，提供给服务器做参考。
然后，这个是文件的 MIME 类型，就是用一个字符串来描述这个文件类型啊
这是一个 JPG 文件？ 这就是文件上传的这么一个消息格式。 下边这几个点，我都列出来了首先认识这个消息格式。 那在写代码的时候做文件上传，是不是要手动的把消息改成这种格式？
不用，这种格式，其实浏览器有一些接口会让你帮你自动去完成接下来下面分析文件上传的实现，就是如何来去写代码。 ，在看这个之前，其实我还想演示一下，再让它再让印象再深刻一点，就这种格式。 那么这个时候，我会用另外一个工具来去请求的服务器来进行上传文件。 这里，我已经准备好了一个服务器，就是后端服务器。
假设就是后端开发人员写的，你不用管。 那么这里一块，我就是用 Node.js 写的。 可以把这个服务器启动起来，怎么启动？ 点击右键，在终端中打开。
然后，这边你你要先安装依赖，这是这里边有依赖，你要先安装依赖，然后就可以运行 npm start 启动那个服务器
那么这个服务器启动到八千端口？ 所以说你可以通过 http://localhost:8000 来进行访问接下来如何来访问？ 可以，往往都是通过浏览器去访问？ 有的时候，其实在测试接口的时候，可以完全脱离浏览器，不需要浏览器？
你发一个 HTTP 请求，谁不能发？ 任何一个软件都可以发送 HTTP 请求，浏览器只是其中一个软件而已？ 可以完全可以用别的。 这里，推荐一个软件，叫 Postman，你下可以下载去，百度去搜一下安装。
这个特别好去调试接口。 有的时候，你在开发过程中突突然出现了数据拿不到，或者是总是提交有问题，你也无法，你可能找了半天错误，调试了半天，你也不知道这一块到底是你自己前端的代码出了问题，还是服务端的代码出了问题，怎么办？ 你就打开这个软件。 如果说这个软件你按照接口文档的要求去请求服务器没有问题的话，那一定是你前端出了问题？
如果说这个软件都出了问题的话，那就是跟你前端代码就没关系了，那就是服务器的问题，可以去做调试的。 这里打开一个选项卡，这里选择看一下接口文档，完全按照接口文档来。 这里有个统一上传接口，下面分析这个接口文档。 通过这个接口文档，如何来上传文件？
## 首先，他告诉你请求的路径是这个，请求的方法是 POST，于是，你这里调成 POST 请求
请求的路径？ 你要写完，ATDP冒号。
## 首先，当然前首先前提条件，你得把后端服务器启动起来啊
一般在公司里边，这个你不用管，一般都是放到另外一台计算机可以启动好的。 会告诉你的访问地址是啥。 那么刚才，看到的服务器的端口是八千。
接下来是的路径，路径就是API uploader啊
这里我顺便说一下，接口里边，一般会给你一个统一上传接口，但不是一定的。 ，什么叫统一上传接口？ 就是整个网站。 可能有很多文件需要上传，比方说上传一些头像，上传一些相册的图片，或者是上传一些邮件的附件，等等，有各种各样的上传场景。
那么它都会使用一个接口来搞定，所有的文件都上传到这个接口，是这样的个意思。 ，有的时候，这个接口呢会让你提供一些额外的字段，比方说，type字段告诉服务器，你上传到底是啥？ 是头像，还是一个附件，还是个压缩包？ 到底是啥？
它一般有有可能会让你告诉他。 但是，这里没有了，直接上传就完事儿了。 请求方法POST，请求路径这个好，接下来他会告诉你字段名字。 字段的名字，就是指的是，提交的请求体里边，就这个地方，这个地方的名字那么在 Postman 里边怎么去设置？
## 首先你找到 body，是不是请求体？
请求体里边他会让你选择请求体的格式。 你看这里边是有很多，平时用的是什么？ 平时用的是这种格式。 节省，那么这种格式是 application json。
但是在文件上传的时候，除非它的文档里边特别说明，他说了，我这里，我这个文件上传呢跟平时的场景不太一样，这次文件上文件上传呢用的是 application json 的格式。 那么这个时候，你就要调成节省，懂我意思吧？ 但是一般来说文件上传都不会用这种格式的。 但是有的时候我确实遇到过一些场景。
一些第三方库，或者是一些我当时遇到过，但忘了是在哪个场景里边了。 它是用 JSON 格式上传的。 那如果说用 JSON 格式上传文件的话，那就是这样子，就普通的 JSON 格式的。 比方说，我这里一个文件 file，它告诉你文件的字段名是 file？
那么后边呢就要写文件的二进制数据。 那么这个二进制数据，一般会进行 base 六十编码，把文件进行 base 六十编码放到这个位置，那就是很长一串了，然后放到服务器。 那么这个 base 六十编码，其实就是把一个文件的二进制变成一个。 普通的字符串儿，一个字符串儿而已。
那么就通通过这种方式把进行编码。 ，JS 实际上是可以进行 BS 六十编编码的。 你可以去百度搜一下 JS BS 六十，就是一句话那么这里顺便说一下。 但是如果说服务器它没有明确，就是接口文档没有明确告诉你的话，那么一般来说文件上传都是使用这个 form data。
这个 form data 这种格式，其实就是这种格式 multipart form data。 ，来看，回到这儿，那么现在按照结合文档的要求，把它设置成这种格式。
接下来来写了写文件
那么这个地方，可以选择是一个文本，还是一个文件？ 这里选择文件，然后来这里选择 key 值，key 值是什么？ ，key 值是啥？ 就是这个字段名，键值对？
那么这是键，这是值吗？ ，key value键值对，说keys就是按那按照符，那按照文档的要求来写，然后值，它这个，posman里面呢给你非常友好的，设置了这么一个按钮，你可以点击选择文件。 这里随便选择一个文件吧，比方说就选择，找一个素材，找一个people，好，就写好了。
接下来直接发送请求，看一下还有没有什么别的要求？
它告诉你尺寸限制，这个文件不能超过一兆。
然后，支持的文件后缀名呢会是这些，这些在接口文档里边都会给你说明啊
如果说你不满足尺寸的要求，不满足文件后缀的要求，那么上传肯定要失败，他会告诉你失败啊接下来下面分析直接上传，这种看到这种格式，告诉你服务器告诉你上传成功了。 当然这种格式，每个公司也不一样，看接口文档。 扣的零表示错误消息为没有错误消息，这没有错误消息。
然后，这个 data 这 data 里边不
就是告诉你这个文件已经成功了，上传到了服务器了。
然后这边呢是文件的就服就是那个文件的访问路径，你可以通过这个路径访问文件
可以也可以看出，这个路径里面跟这个文件名就不太一样了。 那个文件名是 people 一点 png？ 它上传到过后，变成了什么 g 三 u z s 一大堆一长串的字符串，来表示这个文件名。 这主要是为了避免文件重名。
那么也可以其实也可以通过这个地址，你就可以访问到这个图片。 因为它已经到了服务器了，你访问这个服务器就可以访问到这个图片。 OK，这就是一个文件上传的完整流程。 当然，这个这里我没有演示错误场景。
如果说发生了错误的话，比方说你上传了一个很大的文件，这个吧，这个多一点五兆，看尺寸超过限制了，那么它就会告诉你，一个错误消息，文件大小超过限制。 ，如果说你上传了一个别的文件，比方说这里找下载。 ，这个吧，都是告诉你无效的文件类型，这个类类型我不支持，就这么个意思，这就是接口给你做好的，后端开发人员给你做好的，你都不用去管。 ，这里找到那个素材，好，上传？
就成功了，到了服务器了接下来下面分析这个地这个地方，这有个按扣的是什么？ 就可以查看它原始的消息格式扣的。 下面分析到找在左边找到这个 HTTP。 ，你可以看到，这就是它原始的消息格式。
你看，POST请求？ 请求的是这个路径，然后，它的 content type 的消息类型是这 multipart form data 。 这里其实没有换行的，是因为它这边显示不下了。 boundary 是不是给生成了一个定界符？
然后的文件数据是不是在这个两个定界符里边？
这个 data 就是文件的二进制数据。 你看的键值，它无非又是帮你 POST man 就是帮你生成这样的一个消息格式。 让你给你发送一个请求，发过去了？ OK，那么这几块儿就是文件上传，它的消息格式，理解清楚哈接下来下面分析，在的实际开发中，文件上传的场景，为了获得更好的用户体验，通常会用什么样的方式来进行文件上传？
这里，我给他画了个示例图，示示意图。 ，文件上传在页面上的这种展现模式，其实。 千奇百怪，各种各样。 我这里呢画了一种比较常见的模式。
通过这种模式，一些启发。 以后在公司里面遇到了一些其他的模式，你也知道灵活处理。 通常现在是这样子做的：比方说有一个表单，比方说就注册吧，你要填账号、填密码。 我这里没有写重复密码了。
然后，填头像，选头像的时候，它一般会给你一些功能区域，比方说一些按钮，这些东西，让你选择文件上传
然后比方说，我这里就一个按钮，一个上传文件的按钮
点这个上传文件的按钮，弹出一个框框，让你选择一个文件。 选择好了文件过后，这一步它就会发送一个 AJAX 请求，把文件的数据上传到服务器。 也就是说，刚才做的这个事儿，就是统一上传接口就发生在这儿，是在这一步发生的。
注意是在这一步发生的，它不是在这里提交的时候发生上传的，提交的时候没有上传文件的，上传文件是在这里发生的，把文件上传到服务器
那么服务器刚才也看到了，服务器是不是给会给一个文件访问地址？ 我刚才还在浏览器里边去访问了一下，其实 Postman 里面可以看到，服务器是不是会响应给我一个文件访问地址？ 那么服务器把这个文件地址就响应给了谁？ 响应给了浏览器浏览器接下来就可以玩儿了？
可以各各种玩儿法。 比方说浏览器可以这样子做，也是常见的一种做法。 它既然把地址响应给我了，比方说我上传的是一个图片，那我是不是可以生成一个 image 元素？ 你看这儿是不是可以生成一个 image 元素？
那么这个一米九元素，它就给它设置一下这个 SRC 路径，把 SRC 路径一设置，设置成这个地址，是不是这个一米九就可以显示出来了？ 对，跟跟用户的感觉的话，就这里选择一个文件，稍微等了一下，这个地方就显示出来了这是第三步，浏览器会显示这个文件。
接下来最后一步就是点提交
提交的时候跟上传有关系吗？ 没关系了，上传已经完成了。 提交的时候就是把这些信息，什么账号信息、密码信息，还包括之前浏览器响应的这个文件路地址？ 你可以用个变量保存？
你用啥保存都无所谓。 总之，你把这个信息和这个信息以及刚才的响应那个文件地址一起提交给服务器。 这一步有上传吗？ 没有，只是告诉服务器我这个用户我的账号是这个，密码是这个，我的头像不是一个二进制数据，我的头像是一个访问地址，那服务器会把它记录下来。
好好去梳理一下，是这么一个流程。 那么这个时候，来。 实战的去书写一段，书写原生的 JS，把这个效果呢给它实现。 这里呢有一个静态页面，删了，服务器让它启动着。
看一下这个静态页面，这静态页面做的也比较丑，就这么个意思，就这么个意思，我懒得去美化它了。 这玩意儿不用讲了吧，不用说这个页面是怎么做出来了吧？ ，这个没什么好处了，就一点点代码，又自己就可以去看一下啊直接说功能，怎么去实现它的功能，一点做。 直接在这里呢去写一些。
JS，对不起。 ，这个页面上呢有一些区域，比方说账号呢是一个input框，它的一个ID密码呢是一个input框，一个password的一个文上传文件，我把这个删了，把这个删了上传文件，其实这就是这个这里一个按钮，提交注册呢是这么一个按钮？ 所以，我这边呢就把这动笔元素挨着获取到吧。 ，我先把这些动笔元素获取到，反正要肯定要用的。
一个是 username，来自于 document query selector username然后多来几个吧。 一个是 password 密码然后是一个上传文件那个按钮 btn upload，来自于 btn upload。 这边是提交注册那个按钮，submit是那样式，submit好了。 那么接下来来做第一件事儿，第一件事儿是啥？
要搞定这个上传文件，就是这就是最核心的功能点击这个上传文件，它要现在要弹出一个框框，文件选择框框。 那问题是咋弹出了？ 那见了鬼了！ 这个咋弹出了？
问题是？ 咋弹出？ 你要弹出这个框框一。 如果说不考虑样式，应该用啥？
是不是应该用一个元素叫做 input file？ 那它的 type 为 file 这么一个元素？ 这里顺便给他说一些平时开发的一些细节？ 是不是这么一个元素？
但这个元素肯肯定是可以弹出框框选择文件，但是有一个问题，这个元素，它的显示在不同的操作系统上面显示的是不一样的样式。 因为它这里调用的是操作系统的那个文件选择，懂我意思吧？ 所以说它的不同的操作系统里边，它显示的样式不一样，这就跟的用户体验呢造成一些不好的影响。 这都是小事儿，跟功能都没什么关系的，就是让用户体验舒服一点。
所以说往往会自己定义一个按钮，把它样式呢做成各各个浏览器的不同的操作系统看上去都是一样的。 但是，这个按钮它又弹不出那个选择文件的框框，怎么办？ 就是特别简单，我去做这么一件事儿。 ，我先给它 ID 吧。
这个东这个元素一会儿要获取的，叫 uploader 吧。 ，或者叫做 file uploader。 ，这边再加一个，file uploader。 ，就这个元素怎么来做？
把它隐藏掉， display。 那？ 你隐藏你不是看不见了吗？ 但是它必须要有。
然后，我给那个 button 注册一个点击事件
我不是要点它的时候，我要点它的时候弹出文件选择吗？ 那么就很简单了。 我点它的时候，我强行让它也点一次，是不是很简单的？ 它点击的时候我怎么办？
我让 doms file uploader click，它也去点一次。 不就弹出来了吗？ 非常简单？ 一点是不是弹出来了这件事就完成了。
但是现在上传没？ 还没有上传，只是选择文件。 那么现在我要做的是，当他把文件一选择完成之后，他就要上传了。
然后选择这个文件一打开，这个事就要上传了那么这又怎么办？
就要去注册这个事件，它的事件，它有一个事件可以监控他选择文件了。 就这个文件上传框，它一个什么事件叫 unchanged，就它改变了？ 它的值是什么？ 它值就是一个文件。
你选择的文件变了，一开始没有文件，现在选了一个文件？ 或者一开始是这个文件，有现在选成另外一个文件了，它的文件变了，那么它就会触发这个事件。 来打印一下吧，一二三下面分析，点击上传，随便找一个，不是一二三？ 就输出了。
那么在这个时候要干？ 要上传文件。 选择好了文件，这个时候要上传文件。 那么怎么来上传文件？
不就是一个请Ajax请求接口？ 只不过文件上传这一块，如果说要自己去写这个，自己去写这个Content Type，有点繁琐？ 有点繁琐，太麻烦了。 所以说浏览器给提供了一些API，让可以非常方便的来生成这么一种消息提交到服务器那么来写一下，上传怎文件怎么做？
## 首先你要创建一个东西叫做Form Data
又一个 form data，首先创建这么一个东西，这东西就是这东西，其实就是那个 multi part，就是这个东西， form data 你就可以理解为这个东西？ 就可以理解为它就行了。 ，然后，这个 form data 里边，可以使用一个方法叫 append， append 是什么？ 添加一个键值对，添加一个键值对。
那就是添加这一坨？ 这就是一个键值对吗？ 两个分定界符之间的东西，它会自动帮你生成。 你只需要写上键的名字和值的名字就是了。
第一个参数是键，第二参数是值。 键的名字这里写啥？ 是不是要看接口文档？ 接口文档里边它会告诉你这个键的名字，就字段名为 file 。
那么这要看接口文档，不能自己在那里瞎写。 键的名字 file，那么值写啥？ 值？ 这里是文件的二进制数据。
那么这个文件的二进制数据怎么获取？ 非常简单，你要你在这儿不是有个 file uploader 吗？ 就这个东西，你找到这个元素，这个元素里边，docs ，file uploader 这个元素里边有个属性叫 files。 这个元素实际上是可以加多个文件的，只不过通常只需要一个就行了。
它有个文件的，就是数组。 那么你这里取第一个，因为这里只有一个文件？ 你把这个文件给它就行了。 所以说就把它加进去了。
于是，这个变量，它里边就是这个东西，它里边就是这个东西。 不过它在 JS 里边表现成一个对象，它其实里边记录的就是这个东西。 你添加一个建筑，它就可以生成这么一个东西； 再添加一个，它就可以生成这么一个东西接下来就要发送 AJAX 请求了。 那么 AJAX 请求怎么发送？
不就是一个废弃吗？ 请求谁？ 请求哪个地址？ 哪个地址？
是不是看我接口文档？ 他告诉你请求这个地址？ 当然，你前面的一些，a d d p local host 八千？ 这个地址。
然后，后边写上一些配置，method 请求方法呢 post
然后，接下来请求的消息体？
消息体写啥？ 这里你不需要写 header 。 你写消息体的话，你直接把这个 form data 给他，你的 body 就是为这个 form data。 就完事了。
这样子一做，他发现飞起这个方法，他发现你的body是这么一种格式，它会自动调整，它会自动给你调调整成 content type，会自动给你调整成这样子那么现在，这个数据又发过去了，不信看一下。 这里选择一个头像，选择一个people一提交？ 点错了啊其实现在已经发过去了，只是没有打印而已，没有打印而已。 ，太白了。
下面分析这几个网络接口。 后续的，后续的应该是我没有选择，我这里没有选择，你看form data里边没有选择就要看上面那个刚才提交成功的那个请求的时候，你看content type是multipart form data一个boundary？
然后看一下form data，看一下原始格式，原始格式是不是就是这种？
它文件的二进制数据它就没法给你显示了，不然这个显示出来那就啥都看不清。 OK，这就是请求到了服务器了，服务器有没有响应？ 看服务器的响应是不是响应了？ 只不过现在没有获取而已？
其实这接着就特别简单了，我把获取一下？ 解解析成JSON，服务器响应的就是一个普通的JSON格式。
然后，这里把它设成async吧，await这边呢得到这个服务器的响应结果，这边输出一下，就是接下来点击上传
一号一，是因为我之前不是有一次把文件那个删了，导致上传那个 Undefined 导致服务器挂掉了，我把服务器重新启动起来。 ，因为这里只是一个示例服务器，所以说我写的那代码呢就没有去做更多的验证来吧，再来一个文件，刷新一次。 上传一个文件，OK，上传成功了。 下面看控制台，是不是打印出来个服务器的响应结果？
要的是啥？ 要的就这个东西，要的就是这个 data接下来来怎么做？ 是不是要在这里显示出这张图片？ 现在进入到哪一步了？
到这一步了。 现在这一步是不是完成了？ 服务器的响应访问地址完成了。
接下来拿到浏览器这边，浏览器生成一个一米几元素放这儿，不就完了吗那么这里就生成一个一米几元素呗
比方说在这儿吧，写个image元素，先放这儿，给它个id，id就是avatar吧，头像这里先获取这个元素，avatar，image拿这个拿这个image元素，那这个image元素一开始是不是没有？ 为啥没有？ 因为它没有图片路径，所以说，这边呢只需要找到。 这个尔瓦塔给它的 SRC 设置为什么？
设置为服务器响应的那个 data？ 那个图片路径就可以了接下来再看，点击上传，你选择一个图片，它就会到服务器，服务器响应给地址，响应给地址过后，再用 Element 元素把它显示出来？ 就完成上传了。 当然，这里呢也可以完，可以在这里进行切换？
就在这里进行切换那么最后就是点击这个按钮了。 这个按钮其实跟上传就没有任何一毛钱关系了！ 但是我。 还是把它做一下吧。
那么这里我先说一下，就是在文件上传的时候，服务器那边肯定会去验证文件的尺寸、文件的后缀名是否正确。 服务器肯定是要验证的。 但是，一般来说，公司都会要求你前端先验证。 为什么？
是因为服务器为了安全，它肯定要验证，它不能，服务器是绝对不会相信前端的，不是说。 不相信前端开发者，是因为 ATP ATP 请求是谁都可以发，这个服务器它不知道这个请求过来了，这个请，这个请求它过来了，它不知道这个请求到底是谁发过来的，有可能就是刚才用 Postman 发过来的？ 它不能假定这个请求一定是正确的，它所以说它就会做很多的验证。 但是为什么前那么既然它做了验证，为什么前端这一块它也要验证？
是因为减少为了减少服务器压力，一个呢是为了减少服务器压力，二个呢是为了提高用户体验。 那你想，如果说你啥验证都不做，这也是一个常见的问题。 为什么服务器验证了我还要验证一次？ 为什么我验证了服务器还要验证一次？
你验证了服务器肯定要验证，因为服务器不能相信前端发过来的 APP 请求。 那为什么服务器验证了我还要验证？ 是因为如果说你啥事儿都交给服务器的话。 那么就意味着你任何的验证都要先跑到服务器，然后服务器把验证结果告诉你，再跑回来，浪费时间不？
用户懂得慌不慌？ 所以为了提高用户体验和减少服务器压力，很多验证自己前端能做的自己先把它做一遍？ 有有一些明显的错误，比方说你用户名填都没填，密码填都没填，我到什么服务器？ 虽然到服务器，服务器那边也不会通过的，也会验证的，但是我为什么要到服务器？
我这边直接搞定了？ 少去烦服务器。 ，这是有这么一个逻辑在里面，因此在文件上传这个场景也是一样的。 那客户端能够判断那个文件的尺寸合不是合规的？
接口文档里边都有写，包括那个文件的后缀是不是正确的，那么你可以自行先在这里验证。 一般先会在这里对文件进行验证，比方说你有没有是文件有没有上传？ 来，下面分析。 那如何验证？
你其实你把这个东西打印出来就明白了。 File uploader files，就把这个属性一打印出来就明白了。 ，这里我选择一个文件，你看它就是一个尾数组？ 那么这个数组里面每一项就是个文件。
那你如果说这个数组长度为零，说明啥？ 你根本没有选择文件？ 就可以直接先 pass 掉了，就不要去传服务器了。 ，那如果说你选择了文件过后，那么拿到第一个文件，你看文件里边有很多信息。
这个文件的名字，文件的 size，这个是字节，字节，幺零二十个字节等于一KB，幺零二十KB等于一兆，你自己去算，看那个尺寸是不是满足要求。
然后是文件的 MIME 类型？
那么从这里是不是可以拿到文件的后缀？ 看后缀满足要求？ 你自己去弄。 这是那个上一次这个文件修改的时间戳，都可以看得到，？
那么这些信息，就可以供你在这里先先做验证。 那么这里，我就不说了接下来来继续往后做。 其实后边的东西呢就都没啥了。 继续往后做，比方点这个按钮的时候，我要去做一些事儿。
来吧，doms一个什么submit按钮点击的时候，在这里点击的时候，去去做做一些事儿，其实就是一个ajax请求。 比方说这里的我写了个接口示例，就做做一个用户注册吧。 那么这件事跟文件上传有关系吗？ 一毛钱关系都没有了？
一点关系都没有了。 那么去请求这个地址。 ，那么我就来吧，直接去请求这个地址，http localhost 八千 api user reg 请求方法？ method post ，请求方法 post 支持的消息类型就是 content type，那么这两个都可以，这两个都可以。
那么一般来说会选择使用 content type 使用 HTTP 原型节省。 ，当然看服务器支持什么。 有些服务器两种都支持，有些服务器只支持一种那么这个写好过后就是 body 了？ body ，我用 JSON.stringify 把它把这个对象变成 JSON 格式。
它要让你上传什么东西？ 就这三个东西，三个字段要上传，一个是 username，username 呢来自于什么？ u 来自于 doms username 的 value ，password 呢来自于 doms password 的 value，还有个 avatar，那个头像？ 头像？
之前是来自于服务器之前的服务器的响应结果？ 那你可以用变量保存一下，也可以直接通过这个 A B C 元素获取它的 SRC 也行。 Domes，Avatar，就看你自己喜欢哪一种了，反正都行。 总之，就把这个东西给他就行了，那就不就传过去了吗然后在这里，我怎么写错了？
等一下。 对的，对的，没问题，没问题。 我怎么刚才这一折把这个下边都折起来？
然后这边写上一个 I think，这里等待服务器的响应结果啊
这个注册我就是随便，服务器那边就随便写一下，我也没有用数据库，这是假的，就是演示一下而已那么这里直接就输出一下就行了吧？ 输出一下！ 当然，在做这件事情之前，你最好验证一下？ 你这个东西你是不是空的？
有没有上传图片？ 没有上传图片，我现在不让你注册，我给你提示消息。 这个我验证一下，这个也验证一下！ 其实这些事情，服务器也有验证，但是你最好先验证一下，减少服务器的压力。
那我那个服务器我就随便写的，就是说没有验证，让它去验证了。 我主要是输为了说文件上传来看一下吧。
接下来上传一个文件
来一个 people，接下来账号密码，然后呢点击提交，服务器告诉我注册成功。 你的头像是这个地址，你的用户名是这个？ 后续你要做什么，那就是后续的事儿了。 你要跳转页面，跳转到欢迎页面，跳转到首页，跳转到个人中心，那无所谓了，跟这个没关系了。
OK，这就是完整的文件上传的流程。 你只要牢牢记住这个文件上传的本质，就是发一个这么一个消息到服务器。 就完事儿了。 那么什么时候发这个消息？
在页面哪点什么操作的时候发这个消息？ 具体情况具体分析。 比方说像这个地方，我就是在这个点这个按钮的时候发送这个消息过去？ 这个消息给到了服务器过后，服务器一般会给你一个响应访问地址，那么通过这个地址就可以访问到这个文件这就是文件上传。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/11. 文件上传/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>文件上传</title>
    <style>
      * {
        box-sizing: border-box;
      }
      .form-container {
        width: 400px;
        margin: 0 auto;
        background: #eee;
        border-radius: 5px;
        border: 1px solid #ccc;
        padding: 30px;
      }
      .form-item {
        margin: 1.5em 0;
      }
      .title {
        height: 30px;
        line-height: 30px;
      }
      input {
        width: 100%;
        height: 30px;
        font-size: inherit;
      }
      img {
        max-width: 200px;
        max-height: 250px;
        margin-top: 1em;
        border-radius: 5px;
      }
      .submit {
        width: 100%;
        background: #0057d8;
        color: #fff;
        border: 1px solid #0141a0;
        border-radius: 5px;
        height: 40px;
        font-size: inherit;
        transition: 0.2s;
      }
      .submit:hover {
        background: #0061f3;
        border: 1px solid #0057d8;
      }
    </style>
  </head>
  <body>
    <div class="form-container">
      <div class="form-item">
        <div class="title">账号</div>
        <input type="text" id="username" />
      </div>
      <div class="form-item">
        <div class="title">密码</div>
        <input type="password" id="password" />
      </div>
      <div class="form-item">
        <div class="title">
          头像
          <button id="btnupload">上传文件</button>
          <input type="file" id="fileUploader" style="display: none" />
        </div>
        <img src="" id="avatar" alt="" />
      </div>
      <div class="form-item">
        <button class="submit">提交注册</button>
      </div>
    </div>

    <script>
      const doms = {
        username: document.querySelector('#username'),
        password: document.querySelector('#password'),
        btnUpload: document.querySelector('#btnupload'),
        fileUploader: document.querySelector('#fileUploader'),
        submit: document.querySelector('.submit'),
        avatar: document.querySelector('#avatar'),
      };

      doms.btnUpload.onclick = function () {
        doms.fileUploader.click();
      };
      doms.fileUploader.onchange = async function () {
        // 一般先会在这里对文件进行验证
        // console.log(doms.fileUploader.files);

        // 上传文件
        const formData = new FormData();
        formData.append('file', doms.fileUploader.files[0]); // 添加一个键值对

        const resp = await fetch('http://localhost:8000/api/upload', {
          method: 'POST',
          body: formData,
        }).then((resp) => resp.json());
        doms.avatar.src = resp.data;
      };

      doms.submit.onclick = async function () {
        const resp = await fetch('http://localhost:8000/api/user/reg', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            username: doms.username.value,
            password: doms.password.value,
            avatar: doms.avatar.src,
          }),
        }).then((resp) => resp.json());
        console.log(resp);
      };
    </script>
  </body>
</html>
```

**`frontend-interview-network-master/frontend-interview-network-master/11. 文件上传/静态页面.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>文件上传</title>
    <style>
      * {
        box-sizing: border-box;
      }
      .form-container {
        width: 400px;
        margin: 0 auto;
        background: #eee;
        border-radius: 5px;
        border: 1px solid #ccc;
        padding: 30px;
      }
      .form-item {
        margin: 1.5em 0;
      }
      .title {
        height: 30px;
        line-height: 30px;
      }
      input {
        width: 100%;
        height: 30px;
        font-size: inherit;
      }
      img {
        max-width: 200px;
        max-height: 250px;
        margin-top: 1em;
        border-radius: 5px;
      }
      .submit {
        width: 100%;
        background: #0057d8;
        color: #fff;
        border: 1px solid #0141a0;
        border-radius: 5px;
        height: 40px;
        font-size: inherit;
        transition: 0.2s;
      }
      .submit:hover {
        background: #0061f3;
        border: 1px solid #0057d8;
      }
    </style>
  </head>
  <body>
    <div class="form-container">
      <div class="form-item">
        <div class="title">账号</div>
        <input type="text" id="username" />
      </div>
      <div class="form-item">
        <div class="title">密码</div>
        <input type="password" id="password" />
      </div>
      <div class="form-item">
        <div class="title">
          头像
          <button id="btnupload">上传文件</button>
        </div>
        <img src="" id="avatar" alt="" />
      </div>
      <div class="form-item">
        <button class="submit">提交注册</button>
      </div>
    </div>
  </body>
</html>
```

**`frontend-interview-network-master/frontend-interview-network-master/11. 文件上传/后端服务器/user.js`**

```javascript
const express = require('express');
const router = express.Router();
const users = [];
router.post('/reg', (req, res) => {
  users.push(req.body);
  res.send({
    code: 0,
    msg: '',
    data: {
      username: req.body.username,
      avatar: req.body.avatar,
    },
  });
});

module.exports = router;
```

**`frontend-interview-network-master/frontend-interview-network-master/11. 文件上传/后端服务器/upload-handler.js`**

```javascript
const express = require('express');
const router = express.Router();
const path = require('path');
const config = {
  fieldName: 'file',
  sizeLimit: 1 * 1024 * 1024,
  extends: ['.jpg', '.jpeg', '.gif', '.png', '.bmp', '.webp'],
  saveDir: path.resolve(__dirname, './public/upload'),
  createFilename(ext) {
    if (!ext.startsWith('.')) {
      ext = '.' + ext;
    }
    const rad = Math.random().toString(36).substr(2);
    const time = new Date().getTime().toString(36);
    return rad + time + ext;
  },
};

const multer = require('multer');
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, config.saveDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, config.createFilename(ext));
  },
});
class ExtendNameError extends Error {}
const upload = multer({
  storage,
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname);
    if (config.extends.includes(ext)) {
      cb(null, true);
    } else {
      cb(new ExtendNameError('无效的文件类型'));
    }
  },
  limits: {
    fileSize: config.sizeLimit,
  },
}).single(config.fieldName);

router.post('/', (req, res) => {
  upload(req, res, function (err) {
    if (err) {
      let msg;
      switch (err.message) {
        case 'File too large':
          msg = '文件大小超过了限制';
          break;
        case 'Unexpected field':
          msg = `无法找到${fieldName}字段`;
          break;
      }
      if (err instanceof ExtendNameError) {
        msg = err.message;
      }
      res.send({
        code: 403,
        msg,
        data: null,
      });
    } else {
      res.send({
        code: 0,
        msg: '',
        data: `${req.protocol}://${req.hostname}:${
          require('./config').port
        }/upload/${req.file.filename}`,
      });
    }
  });
});

module.exports = router;
```

## 相关资料

- readme.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- [settings.json](../../materials/frontend-interview-network-master_frontend-interview-network-master_11.%20%E6%96%87%E4%BB%B6%E4%B8%8A%E4%BC%A0_.vscode_settings~771a9091.json)
- [package-lock.json](../../materials/frontend-interview-network-master_frontend-interview-network-master_11.%20%E6%96%87%E4%BB%B6%E4%B8%8A%E4%BC%A0_%E5%90%8E%E7%AB%AF%E6%9C%8D%E5%8A%A1%E5%99%A8_package-lock~86be5b5f.json)
- [package.json](../../materials/frontend-interview-network-master_frontend-interview-network-master_11.%20%E6%96%87%E4%BB%B6%E4%B8%8A%E4%BC%A0_%E5%90%8E%E7%AB%AF%E6%9C%8D%E5%8A%A1%E5%99%A8_package~8f45cd01.json)
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[跨域-JSONP](/2026/12/05/duiyi/1751-interview-m06-010/) ｜ 下一篇：[输入url地址后](/2026/12/05/duiyi/1753-interview-m06-012/) ➡️ ｜ 返回模块 ｜ 所属合集
