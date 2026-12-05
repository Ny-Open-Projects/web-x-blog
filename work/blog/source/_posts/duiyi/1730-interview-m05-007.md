---
disableNunjucks: true
title: "File API"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# File API
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 34 分钟 ｜ **篇目**：1730 / 2037


File API：提供**文件操作相关**的接口、属性、方法。

## 为什么需要它：老方案的痛

`<input type="file">` 选完文件，界面上只显示文件个数（连名字都没有），体验极差。以前客户端不能读本地文件，只能**先上传到服务器 → 服务器存好 → 返回图片链接 → 才能预览**。后果：无法在客户端验证/读大小/判断类型/**预览**；选头像换了五六次，服务器堆了五六张冗余图；多文件上传更是回天乏力。**HTML5 的 File API 允许 JS 读取本地文件**（不能直接访问，依赖用户行为——用户在 file 控件里选了文件才行）。

## 四个概念

- **File**：实例对象，代表**单个文件**，继承自 Blob（二进制原始数据——计算机最终都处理二进制）。提供 name、size、**type（MIME 类型）**、lastModified 等**只读**属性（文件大小你强行改成 3KB？不行，只读）。也可以 `new File(内容数组, 文件名, { type, lastModified })` 自己造实例（少用，了解）
- **FileList**：**类数组对象**（同 arguments，不是真数组），成员全是 File 实例。length 属性 + item 方法，但既然是类数组，`files[0]` 直接取，item 很少用
- **FileReader**：读 File/Blob 内容的
- **Blob**：文件的二进制原始数据

**获取入口**：给 input 绑 change 事件 → `event.target.files` 就是 FileList（多文件要加 multiple 属性）。

## FileReader 实战

```js
const fileHandle = event.target.files[0]
const reader = new FileReader()
reader.readAsText(fileHandle)          // 读文本
reader.onload = function (e) {
  console.log(e.target.result)         // 读完后 result 是文本字符串
}
```

**读取是异步的**——必须绑 onload 拿结果。**图片预览**换 readAsDataURL：读取完成后 result 是 **dataURL 格式字符串（base64）**，图片文件可直接赋给 img 的 src——困扰已久的"客户端图片预览"就此解决：

```js
reader.readAsDataURL(fileHandle)
reader.onload = (e) => {
  img.src = e.target.result
}
```

## 综合实例：头像预览框

结构：label 包住隐藏的 input file（**点 label 会触发关联控件**，所以 input 直接 display:none）+ 一个 div.upload-image（150×150、skyblue 虚线圆角边框）+ div.cross 十字架（**::before/::after 两个伪元素**：宽 30 高 2 与宽 2 高 30，绝对定位 calc(50% − 15px)，after 转 90 度）。读取后把 dataURL 设成 div 的背景图（background: url(...) no-repeat），选完图把十字架 opacity 设为 0。用户换图？再点再选，重复即可。这例子的坑：`event.target.files[0]` 写成 result 就读不到。

## File System Access API（新的、别搞混）

**File API 与 File System Access API 是两套完全不同的规范**，很多人搞混。后者是未来的主角：**不仅能读还能写**——浏览器里从打开到编辑到保存一套到底，完全可以做文件级的离线存储（示例：网页版 TextEditor，new/open/save 齐全，保存的文件直接出现在桌面）。**遗憾：目前只有 Chrome 支持（Can I Use 上连绿色都没有），中英文资料都少**。给两个扩展链接（MDN + 博客示例）自行了解，等支持面广了再单独研究。

## 小结

File API（成熟，Can I Use 一片绿）：input file + change 事件 → event.target.files（FileList 类数组）→ FileReader 异步读（readAsText 读文本 / readAsDataURL 得 base64 预览图）；File System Access API（新规范、可读可写、Chrome 独苗）作为了解。两套规范千万别混。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， 好，本篇的话，看一下这个 file API 。 file 的话，它翻译成中文就是文件的意思。 说这个 file API 的话，顾名思义就是干嘛？ 顾名思义就是提供一些和文件操作相关的一些这个接口，一些属性，一些方法，那这边，看一下。
那首先的话，还是来首先这个 file API ，做一个简单的这个介绍下面分析。
## 首先的话，知道 HTML 的话有这个 input 表单控件？
这个经常用的，input 表单控件。
然后这个 type 的话，你可以把它设置为什么？
你可以把它设置为 file，file 就是什么？ file 的话，它是不是就是一个上传文件？ 比如说这边，把它复制一下，复制了之后，我这边打开了，我这边的话就直接放了一个这个 input，然后 type 是 file。 保存一下，保存了之后，然后接下来的话，显示出来的是不是就是这个样子？
我可以在这边的话，我可以选择一个文件，比如我找一张这个图片，找一张图片打开，看到没有？ 那现在的话，这个这边的话，你就已经选择了一个文件了，是一个 JPG 的这个图片，但是这种显示方式非常的不友好？ 非常的不友好，用户选择了之后，用户都看不到。 就自己选择的这个图片是什么？
那在以前是怎么做的？ 以前的话，由于这个客户端，它不能够读取本地文件，那以前是怎么办？ 以前的话，选择了之后，然后接下来就把这张图片上传到服务器，上传到服务器之后，服务器存储好了之后，服务器再把这张图片给你返还回来，返还回来之后，然后接下来你在本地，你就可以把服务器给你返回的这个图片显示出来，看到没有？ ，那以前没办法，以前只能这么做，只能这么做，所以以前的话也会有一个问题，就会导致你的这个服务器有大量这个冗余的这个图片？
比如说这个用户，比如选这个，选这个图片，然后觉得不太好，那接下来的话我又换一张？ 我又点，我又换一张，换一张，我觉得这张也不太好，然后这样我又换一张，那完全有可能吧？ 那最后的话，比如说用户选了五六次，然后接下来只有最后一次是符合他的要求的。 ，比如经常就是在上传头像的时候，是不是会遇到？
只有最后一张是符合要求的，但是你现在的话，服务器就把你前面选的那五六张是不是都上传到服务器了？ 那以前的话也没办法，只能这个样子，这个是选择文件前是这个样子，选择文件后是这个样子。 可以看到这种做法用户体验非常的差？ 无法在客户端对文件选取。
就是对用户选取的文件进行一个 validate，就是验证。 你在客户端没办法验证，也没办法干嘛？ 也没办法读取文件的大小，然后无法判断文件的类型，无法预览，就这些的话你都做不到，都做不到！ 无论你是要验证也好，还是要读取文件大小也好，还是要判断文件类型，还有一个就是最重要的预览，都做不到，都只能干嘛？
都只能没办法先上传到服务器端。 服务器端那边来判断文件的大小，服务器端那边啊来判断文件的类型，啊判断了之后把结果返还给你。 你如果要预览先上传到服务器端，那服务器端上传完毕之后再把那个图片链接给你，然后你才能预览，明白吧？ ，然后如果是多文件上传，那这个 JavaScript 更是啊回天乏力。
你看我这边的话加一个这个啊 multiple，啊 multiple。 那这个的话，是不是就是可以多文件上传？ 比如说这边，回到这边代码，加上这么一个 multiple 保存，保存了之后，然后接下来回到这边，这边的话，来选择多个文件，比如这边选择三张，打开，你看这边呢就显示三个文件，其他啥都没有了，连文件名都没有了。 刚才好歹还有一个是文件名，现在的话连文件名都没有了，就显示三个文件，看到没有？
所以以前的话，这种体验。 非常差！ 但是 HTML 五的话给提供了什么？ 给提供了 file API。
有了这个东西之后，一切就不同了。 这个 file API 它就是干嘛？ 它允许使用这个 JavaScript 来读取本地文件，可以读取了！ 但是不能直接访问，它依赖于这个用户的行为。
OK，好，然后比如用户在这个 type 等于 file 的控件上。 选择了某个文件之后，那接下来的话就可以干嘛？ 就可以使用这个 file API 来访问这个文件的一系列信息，一系列信息那这边，首先，这边下面分析几个概念。
## 首先的话，这边有一个这个 file，file 的话它是一个实例对象，代表的是单个文件
然后这个 file list，file list 的话它是什么？
它就是一个类数组，一个类数组对象。 ，里面存储的就是一个的这个 file，这个相当于这个 file list 里面存储的就是一个的这个 file然后接下来还有一个这个 file reader，这是拿来读文件的然后叫这个 blob，blob 的话它是这个文件对象的这个二进制原始数据。 这些的话你先有个印象，先有个印象，一会儿看了实际例子你就知道了，那一个来看，你看这边先看 file 对象，然后 file list，然后 file reader。 ，一个来看。
那首先的话是 file，file 对象的话，它就代表是什么？ 代表是一个文件，用来读写文件的信息，继承了这个 blob 对象，或者说它是一个特殊的 blob 对象。 blob 就是什么？ blob 就是二进制。
知道的计算机只能处理二进制？ 所以最终你文件也好，还是什么也好，最终都是二进制。 所以这个文件的话，它就继承了这个对象啊最常见的使用这个 file。 它的这个场合就是什么？
最常见的这个场合就是，上传的时候。 那这边下面分析，把这个例子写一下，multiple就不要了。 这边呢就是一个简单的一个上传控件然后接下来的话，在这边script这边给个id，id等于file然后接下这边哇一个这个file等于一个document点get element by id这边的话，file这里的话是不是就拿到这个控件了？ 拿到这个控件之后，我给它绑定一个什么？
我给它绑定一个 on change 方法，看到没有？ 绑定一个 on change 方法，也就是说它发生改变的时候会触发这个方法。 触发这个方法之后，然后接下来的话，这边它会有一个 event 对象，事件对象，事件对象上面就有一个什么？ event 点 target 点这个 files。
这个是什么？ 这个就是一个 file list，就是这边回到这边 file list，什么？ 是不是它是一个类数组对象？ 这个类数组对象里面装的是什么？
装的是一个的 file这边的话，其他的先不做，先干嘛？ 先把它打印出来，先看一下。 ，保存，保存了之后，然后来到这边，然后打开，比如打开这张塞尔达，打开。 看到没有？
这边是不是打印出 file list ？ 看到没有？
然后由于现在只有一个文件，所以这边的话就是只有一个零
然后里面是不是 file？
你把它展开，看到没有？ 这个 file file 它是个对象，对象里面是不是包含了这个文件一系列这些信息？ 它的名字、它的 size、它的 type，看到没有？ 这些信息是不是就包含了？
那你如果是什么？ 如果是多张图片，比如说这边的话，把这个 multiple 加上。 multiple加上之后，然后接下来这边来，好，直接选择三张，走，看到没有？ 这边零一二三个文件，它是一个类数组对象，注意，file list是一个类数组对象，它不是数组。
这个类数组对象之前学过的那个 arguments，arguments是不是就是一个类数组对象？ ？
然后接下来这边每一个每一个是一个 file
对象 file 对象里面就包含了当前这个文件的是不是一些具体的这个信息？ 看到没有？ 所以说你这边的话，一下子就这两个东西，你是不是就都明白了？ 一个是 file，一个是 file list？
file 代表单个文件，提供了诸如 name、 file size，然后接下来的话，这边这个 type ，这个 MIME type，对的，就是它的这个类型，反正一些只读文件的信息。
## 注意，它是只读的哟，你能不能去改它？
你能不能去改它？ 一个文件本来，比如说它的这个大小就是这么大，比如就是一KB，你强行给它改成三KB行不行？ 这不肯定不行？ 所以它都是一些只读的属性。
然后接下来第二个，file list，一个类数组的file对象集合
你看现在这两个你是不是就看得懂了？ OK，这是关于这个file。 ，浏览器的话，原生提供了一个这个file的构造函数，就的这个file实例对象。 你除了可以使用这个，比如说这边刚才是使用什么？
是不是那个上传文件的控件，监听它的这个清级事件，是获取到的这个 file？ 除了这个以外的话，你可以自己来生成 file 实例对象。 怎么生成？ 就是这边 new 一个 file，啊 new 一个 file new 一个 file 人，然后接下来它这边接收三个参数，一个是 array，啊它是一个数组，表示文件的内容； 一个是 name，你这个文件的名字。
然后一个是 options，options 是一个配置对象，里面可以配置这两项，一个是它的 type，一个是它的这个 last modified，就是上次修改的时间。 你看刚才那个 file 打开是不是就是这些东西？ 有 name，有 size，有 type，有这个 last modified，是不是有这些信息？ 那我这边就可以干嘛？
我这边就可以自己来创建一个，比如说这边我把这个注释掉。 看到没有？ 自己创建了一个 file 实例对象。 那这个 file 实例对象的话，那下面就有这些属性，就在这边儿，有这些属性。
这边你可以打印出来看一下这边看到没有？ 这边 console 点 log file last modified，然后加这边 file name，然后 file size， file type，你看一下，这儿这边是不是有？ 这边就有。 ，当一般的话不会，就是自己来 new 一个 file ，一般不会。
当然有些就是特殊场景下会，这个的话后面就是做做实战的时候遇到了再说。 先了解，就是我这边可以 new 一个 file 对象，先了解这个知识点就可以了。 那本篇，主要还是看什么？ 主要还是看，就是通过上传控件去上传一个文件的时候拿到的 file 对象，这是这个好下一个下一个的话是 file list file list的，刚才是不是已经看了？
它是一个类似数组的对象，每一个成员都是什么？ 都是 file 实例，就是一个 file 对象。 这个刚才也已经看了，这个就不说了然后 file list 实例属性，它的属性有什么？ 有 length length，刚才是不是看到了的？
它有 length，然后它方法的话是 item。 item的话就是获取到某一个文件，但是因为它是一个内数组，所以可以直接通过这种方式来获取。 说这个item一般也不怎么用，什么意思？ 就是我这边的话，比如我这边multiple，然后这里的话我要获取第一个文件，第一个文件我这边是不是直接加个零就可以了？
因为它是一个内数组，它是一个内数组对象。 那我这边的话，我选择三个。 你看这边，是不是直接就是获取到第一个？ 我可以直接就这样子获取，直接通过这种类数组的形式来获取。
所以这个的话一般也用的很少。 这是关于 file 和 file list然后接下来下一个，下一个的话是 file reader， file reader。 ，这个就是用来干嘛的？ 这个的话就是用来读取 file 对象的内容，或者 blob。
因为说了这个 file 它是不是就继承于这个 blob？ 所以它可以读取 file 和这个 blob，用来读取文件的内容，来读取。 那这边下面分析，首先的话，你这边可以 new 一个 file reader，然后接下来的话，它有这么一些属性。 我不打算挨着念，没有太大的意义。
你这边的话，大致搂一眼，一会儿用到一个，回来看一个。 有这些属性，然后接下来有什么？ 有这些方法，有这么一些方法。 OK然后接下来干嘛？
直接来写个例子，写个例子，你来看。 那我这边的话，我这边怎么做？ 我这边的话，先新建一个吧。 来到我这边，我这边先新新建一个，新建一个，比如test点txt，创建一个文本文件。
比如说这边的话，this is a test，是不是写了一句话然后接下来在这里。 这里的话，这边首先还是 file on change然后接下来的话，下一步，下一步的话，首先保存一下，这个 multiple 就不要了。 ，这边保存一下这个 file。 ，这边也叫 file 不太好？
这边取个啥名？ ，比如说叫做这个 file handle。 file handle 等于个什么？ 等于个 event 点这个 target。
点这个 files，然后零？ 取它第一个，取到这个文件，取到这个文件之后，下面分析取到没有？ 那肯定是取到了。 刚才是不是已经看过了？
肯定是取到了那这边再来看一眼，选择文件，然后桌面，然后这个打开，这肯定是拿到了的拿到了之后，然后接下来的话，下一步。 下一步干嘛？ 下一步我就要开始读取了。 下一步，下一步我就要开始读取文件了。
怎么读取？ 先创建一个 file reader，这边哇一个 reader 等于个什么？ 等于个 new file reader。 看到没有？
读是用谁来读？ 是用这个 file reader 的实例对象来读。 Okay. Good. Then next, here we call its method. It's an object, so it has methods. Good. Then next, here we have a read as text. See? Then we throw who in?
Throw your file, ah, throw your extracted file in. Let's look at this read as text. This text is in which position? Here. See? Here, after reading is completed, the result property. 将返回文件内容的文本字符串。 ，该方法的第一个参数代表文件的 Blob 实例，第二个是可选的。
OK，好，那这边第一个第一个的话是不是就是这边把这个 file 传进去传进去之后，然后既然它就开始读，但读的话它是这个异步的？ 我不可能在后面等着。 那既然我知道我就是它什么时候读完？ ，什么时候它读完我才知道？
那这边的话要给它绑定一个什么？ 绑定一个 unload 事件，给 file reader 绑，给 file reader 绑绑一个 unload 事件，它是一个监听函数，通常在什么？ 在这个函数里面使用 result 属性拿到文件的内容，看到没有？ 所以说这边的话，就给它绑定一个事件，reader 点 unload 等于一个 function。
当你读完了之后，你这行代码。 十九行代码，十九行代码是不是在读取？ 读取文件的内容，读取文件的内容，读完之后它就会触发这个 unload然后接下来这边呢就会有一个事件对象传进来，传进来之后，然后接下来的话这边，event 点 target 有一个什么？ 有一个 result。
OK，好，那这边下面分析行不行？ 那这边的话保存一下，看一下能不能把这个文件，就是的这个 test 的文件。 能不能读出来？ 保存，这边要选择？
选择 text，打开读出来没有？ 是不是就读出来了？ 就读出来了。 ，你看这边的话，你这个 file reader 是不是就快速入门了？
所以刚才那些 API 的话，没有必要一个去看？ 没有必要就是，先来看这个，然后接下来再来看这个，没有必要用一个去看一个。 ，这些的话，这些 API 学习都是这个样子的，明白吧？ 用一个看一个啊然后下面的话是一个读取图片的这个例子，下面分析。
这边的话就加了一个 image，加了个 image但这个 image 的话，现在这边是不是没有东西？ SRC 这边没有？ 那现在的话，这里是啊空空如也，这里是空的。 但这里的话有一个这个 image。
有一个 image，好，然后接下来下一步，下一步的话，这边就仍然是绑了 unchanged？
然后接下来拿到这个文件，拿到这个文件，然后接下来这边开始干？
是不是开始读取？ 读取了之后，然后接下来的话，这边 unload，好，这边的话稍微就有一点不一样了，就是这里的话，要做的就不再是打印了，然后接下来这里，这里的话也有变化，我把这儿删了吧。 把这删了。
首先的话，这边的话是创建一个这个 file reader，这一步没变然后接下来的话，我要开始读取这边的话就是 reader，要调什么方法？
调这个方法，调这个方法，read as data URL，看到没有？ 调这个方法。 这个方法的话是读取完成之后，result 属性将返回一个这个 URL 格式的这个字符串。 代表文件内容。
对于图片文件，这个字符串可以直接用来设置 image 元素的 src。 ，这个是不是就很方便？ ，要的就是这个。 所以，这边呢就使用什么？
使用这个 read as data URI，用这个方法去读读你的这个 file。 看到没有？ 读了之后，然后就像我这边仍然是给你绑定一个什么？ 绑定一个 load unload然后接下来的话，这边是不是会有一个 event？
event，然后接下来的话，这边 event，好，这边先打一下， log event 点 target 点 result，保存，保存了之后，然后过来搂一眼，好，选择文件，找一张图片，比如这个，打开， file。 A field, uh, on this is blob. Ah,这边的话稍微有一点问题。 这边下面分析。 ，这里的话，这个是不是传错了？
这边，是叫做 file handle。 ，把这个啊保存，再过来看选择，然后图片拿一张走。 ，你看这边是不是读出来了？ 读出来了，只不过它是以什么？
是不是以 base 六十四的形式？ ？ 刚才的话，这边写了有，在哪里？ 在这里。
这边不能直接进行 base 六十四解码，必须把这个前缀从字符串删除以后再进行解码。 他这边是说了这个 base 六十四能否解码的问题这边的话是可以直接用的。 他这边的话，这个图片它直接就转成这个 base 六十四了。 那这边怎么用？
这边这个样子拿到这个 image，给个 ID。 id image好，这边的话拿一下这个 image，一个 image 等于一个 document 点 get element by id image，是不是先拿到之后，然后接下来这边的话直接把这个结果就设置为什么？ 设置为这个 image 的 src，就可以了。 OK，好，那这样这边保存一下，保存了之后，然后这样这边下面分析，选择，然后找一张图片，打开。
看到没有？ 是不是就搞定了？ 选择找一张这个图片，打开，是不是就OK了？ 那困扰了很久的这个客户端图片预览这个问题，是不是就可以用这个 File API 来解决了？
就可以用这个来解决了啊然后在后面，后面的话我这边写了一个综合一点的这个实例，其实也是预览图片。 也是预览图片，只不过我把它写的好看一些。 那这边下面分析，把这个例子来看一下。 这一块儿这块儿我就删了。
这些代码的话，在笔记里面都有，笔记里面都有。 我这边就不留了啊那把这个例子来写一下。 这边的话，首先给一个 label，给一个 labellabel 的话把它包起来，包起来，然后接下来这边的话有一个 input。 file file,然后给一个id id的话就是一个file，然后接下来这边的话给一个div, OK好，那目前为止的话，这边，这边是不是就有一个上传控件？
那下面还有一个什么？ 还有一个空的div，还有空的div, div的话我这边的话给个class，然后是一个cross，不不，这边的话是有一个 upload image。
然后加这边，这个这边再来个 DIV，这个 DIV 拿来做十字架，cross
OK，好，那接下来回头是要把这个隐藏的，就这个 input 是要把它隐藏掉的，隐藏掉。 由于你这边是 label 啊 label，然后加两者是不关联了的？ 而回头用户的话，点的是它，点击的是它，点击的是它，然后就会触发什么？ 触发这个上传控件的点击事件，OK这边下面分析。
现在的话，这边还是空的然后接下来的话，这边来写一下这个 CSS就直接写在这儿。 这边的话，style然后接下来这边点 upload image，宽给个一百五，高给个一百五给了一个这个 border 一 px，设这边给的是一个 dash。 ，一个虚线，然后给了一个这个 sky blue 天蓝色，好，给了一个这个 border radius border radius，好，给了一个三十像素，好，然后在这边呢给了一个 position relative，因为一会儿这个十字架十字架的话要绝对定位，然后在这边 cursor 给了一个 pointer，好，然后这里的话就已经出来了，看到没有？ 这个东西就已经出来了出来了之后，然后接下来的话下面分析这个 cross。
da cross，来做那个十字架。
## 首先的话，这边宽给个三十，高给个三十，好
然后接下来这边，一个 position absolute 绝对定位，绝对定位的话，这个 lift lift 的话等于一个等于一个什么？
等于一个百分之五十减去一个十五像素，因为你这个宽是。 三十？ 减去它的一半，好 top 的话是不是也是一样？ ，这边呢 top，好，然后为了让你看得到这个框框，这边的话给一个给个 border ，solid，保存一下，好，这个框框是不是有了？
有了之后，然后接下来下一步，下一步的话，这边通过 before after 来做了一个十字架，cross before。 添加一个伪元素，content是一个什么？ 是一个空。
然后宽给个三十，高给个啊两像素，然后给一个背景颜色
背景颜色的话也是什么？ 也是一个 sky blue。 OK，好，那这边，下面分析。 ，怎么没有？
背光灯，我看一下 content，然后宽三十。 高两像素，边框的 corner 这边，这边怎么没有出来？ 这边点 close before，我看一下，这里应该是对的。 那我这边我定位定一下，是不是被挡住了这边呢 position absolute，然后接下来这边 top。
Top 的话，CLC 把它定位到中间是百分之五十，然后减去个一像素，因为它的高度是二？ 保存一下，有了，有了？ 刚才是被挡住了啊然后 before 做完了，那 after 是不是一样的？ 只不过 after 的话，你注意要旋转一下after after 的话，你这边要把它旋转一下，这边 transform。
然后 rotate rotate 这边的话，九十度啊
然后其他的话，这边的话要把这个 lift 设置一下， lift c l c 百分之五十减个十五像素，保存五
看一下这边的话，这边没改，这边是 after保存是不是出来了？ 这里就出来了出来了之后就可以把这个 cross，把这个 border，这个 border 就可以不要了那这边呢样式就写好了。 样式写好之后，然后现在这个是不是要让它隐藏？ 回头点这个的话和它是不是关联在一起了的？
用 label 关联在一起了。 你看我现在我比如说我鼠标我点它，是不是仍然会触发那个 input？ ，所以说这边呢就直接把那个 input。 把那个 input，然后 type 等于一个 file，把它干嘛？
把它 display long？ 保存一下。 OK，好，用户点这个，点这个是不是就可以？ ，打开这个文件选择？
可以选择这个文件，上传文件然后接下来的话，下一步，下一步的话其实就和刚才做的很相似了。 下一步的话，这边就是。 script，首先的话，把那个几个文件先拿到一下。 这边的话，var一个这个file，等于个什么？
等于个documents点这个query selector。
然后这边的话就是井号file，这个拿到什么？
是不是拿到这个上传控件？
然后接下来的话，把那个把这个div
就是整个这个 DIV ，包括这个十字架，也要拿到。 十字架一会儿再说这边这个 DIV DIV 的话，这边的话就是 document 点 query selector这边呢就是应该是点 upload image？ 把它拿到之后，然后接下来的话，下一步，下一步的话，这边是不是就是应该是 file 点 on change？ 是不是就和刚才是一样的？
然后 function
OK，好，然后接下来下一步，下一步的话就拿到的这个这个用户，他这边的话就是他选择了文件之后，拿到他的这个文件，怎么来拿他的这个文件？ 是不是就和刚才是一样的？ 刚才的话下面分析，刚才的话在这里是不是通过？ 是不是它有一个这个 files？
通过这个 files 可以拿到。 OK，好，那回到这边，之前是通过事件对象来拿的？ 那还是通过这个吧，还是通过这个。 但其实这边，通过这个 file file 也可以直接拿到那这边呢就直接 event 点 target 点什么是 result？
它拿到的是一个什么？ 拿到的是一个 file list，然后这样我这边直接干嘛？ 是不是第一个？ 这边挖一个 file handle，先拿到了之后，然后接下来下一步，下一步的话是不是就是要读取？
所以接下来这边就开始读取。 这边的话是首先要挖一个 reader 等于一个 new 这个 file reader，创建一个 reader 对象。 ，这边写错了，这边的话是 reader然后接下来的话，这边使用这个 reader，reader 的点 read as data URL，然后去读什么？ 读这个文件，是不是去读取？
读取了之后，给这个 reader 绑定一个 on load 事件？ 当你读完了之后，会触发触发的话，然后接下来这里。 这里的话，通过事件对象，然后 event 点 target 点 result，是不是拿到你这个读取文件的这个内容？ 拿到读取文件的内容之后，然后既然我把这个内容设置为什么？
是不是设置为这个 DIV 的背景图就可以了？ 把这一块设置成背景图，那这边呢就是 DIV 点这个 style 点什么？ 点这个 background 等于。 ，这边呢就 URL，好，然后在这边把这个拿过去，然后后面的话是一个就设置下这个背景图的样式，然后 No Repeat那这边保存一下，来看一下，点击，好，选择这个，比如这个头像，打开，好，这边是不是报错了？
报的这边。 ，零有问题，这边 event 点 target 好，我看一下这里哈这里的话不应该是 result，这里应该是应该是 files ？ 应该是 files再来，走，是不 OK 了？ 一个图片预览就 OK 了OK 是 OK，这个十字架是不是很不好看？
把这个十字架。 把它处理一下。 那处理的话也很简单。
## 首先的话，在 JS 里面，把它获取到，回到这边
这边的话，一个这个 cross 等于一个 document 点这个 query selector。 这边的话，cross 拿到之后，然后接下来把它设置为什么？ 是不是设置为透明就可以了？ cross 点 style 点这个 opacity。
等于个零，OK，搞定。 ，你看这边的一个这个，比如说用户在填表单的时候有个要求，他上传头像，那这个头像的预览，你看这边就做完了。 ，比如说这边打开是不OK的？ 那用户呢这边的话可以换图片，打开是不OK的？
就OK了！ 你看这个就是一个File API的一个实战。 ，一个综合实力，话可以试一试？ 自己敲一敲，OK？
你可以把视频暂停了，把这个例子自己敲一下，这个也不难？ 代码也没多少行，OK那最后的话就是，实例讲完了，讲完了之后，然后接下来最后的话就需要就要再介绍一个叫做 file system access API。 这个是什么？ 下面分析，看上去上面的这个 file API 还不错？
刚才使用这个 file API，是不是实现了这个图片的这个预览？ 是不是实现了这个功能？ 但是它仅仅是干嘛？ 它是不是能够读取你本地的文件？
它和这里要讲的离线存储有啥关系？ 你想一想，整个这一章，都是在讲什么？ 是不是在讲离线存储？ 无论是 cookie 也好。
还是 Weibo Storage 也好，还是 Weibo SQL，包括这个 Index 的 DB，这些东西是不是都是这个可以在你浏览器是不是离线的存储数据？ 那你这个 File API 的话，它是干？ 它是不是读取文件？ 它和我的这个离线存储有啥关系？
其实是这样子的，File API 的话，它确实只能干嘛？ 只能读取文件。 它确实只能读取文件，那是但是，有一套新的API规范又推出来了，这个叫做什么？ 这个叫做File System Access API。
注意这两套是不一样的，一个是File API，一个是File System Access API，它是两套规范，千万要注意哈
这个我给你画一个重点，不要搞混了，因为很多人搞混，很多人搞混。 ，它是两套规范，千万不要混淆了！ 你看这边，这个是 file API 的规范，看到没有？ ，挺多的，挺多的。
然后这个是 file system access API 的规范，看到没有？
完全是两套规范，不是同一套，知道吧？ 看到没有？ 这是 file API，这个是 file system access API，不要搞混了，OK？ 。
然后关于这个 file system sys API 这套方案的话，基本上就应该是未来的这个主角了，因为它不仅仅是可以读，它还可以干嘛？
它还可以写，还可以写。 那是不是就是可以用它来做这个文件版本的离线存储了？ ？ 你看我这边写的有这个 API，对于前端来讲意义挺大的，意义挺大的。
为什么？ 因为有了这个功能，完全就可以通过这个浏览器啊来走。 从什么？ 从打开到编辑到保存，一套到底，一套到底，就是你要打开一个文件或者新建一个文件，那接下来进行编辑、进行保存，都可以做了，都可以做了，就在浏览器端做哟。
## 注意在浏览器端做就都可以了，但是现在比较遗憾的就是什么？
只有谷歌支持，你看我这边把这个我通过 Can I Use，把它打开，是权限标红。 就只有谷歌支持，谷歌支持都还不是很好的支持，看到没有？ 都没有一个绿色的，压根儿就没有绿色！ 而且这个API的话，目前来讲的话，就是中英文资料都比较少，无论是中文还是英文，英文都很少！
英文它的资料都很少，就更别说中文了，知道吧？ ，所以我这边的话就不做这个过多的这个介绍了。 这个的话就是可能还要再过几年吧，再过几年。 慢慢随着这个浏览器的这个支持越来越多了之后，慢慢用的就越来越多。
那这边的话，就是你如果对它感兴趣，我这边给了两个扩展的这个链接，一个是这个 MDN 的，这边有一个这个 File System API，这边呢你可以看一下，当然这边是英文的，是英文的。 还有一个是什么？ 还有一个是这个，这个我不知道我打得开不？ 我打得开。
打的开，一个是这个，这个是别人写的博客。 他这边就演示了个例子，你可以看一下。 他说这边演示的这个例子还挺有意思的，就这个 Text Editor，看到没有？ 你看这个就微博版本的哟，看到没有？
微博版本我这边的话，你看我这边可以，看到没有？ New Open Save，看到没有？ ，这边是历史记录，这边 Edit，看到没有？ 我这边的话，我写一个，比如说今天。
学习了 file API 相关的知识然后在这边，我可以保存，看到没有？ 强大不？ 是非常强大然后在这边，假设叫做 test 二，二，好，保存。 OK，你看，在我的桌面上。
在我的桌面上，是不是就有了这么一个文件？ 看到没有，就有这么一个文件。 那你回头的话，用这个是不是就也可以做离线存储？ 相当强大的一个API，相当强大。
下下来的话，你可以自己了解一下，？ ，这个后面就是随着这个资料变多了之后，我这边的话，到时候我单独抽个时间，单独研究一下，然后做一期视频来介绍这个，？ OK。 ，这就是本篇。
本篇的话，主要就是介绍这个 file API，这个你要知道。 这个已经很成熟了，这个非常成熟了。 这边你可以用那个 Can I Use 看一下，三 W 点 Can I Use 点 com 。 你这边呢就是 file API ，你看这个是不是很成熟？
这个至少有绿色？ 至少有绿色啊就是本篇吧，介绍了这么一个，然后这个的话作为了解，这个作为了解，本篇的话就先到这里啊再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-browser-master/frontend-interview-browser-master/07. File API/File API课堂代码/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
    <style>
        .uploadImg{
            width: 150px;
            height: 150px;
            border: 1px dashed skyblue;
            border-radius: 30px;
            position: relative;
            cursor: pointer;
        }
        .cross{
            width: 30px;
            height: 30px;
            position: absolute;
            left: calc(50% - 15px);
            top: calc(50% - 15px);
        }
        .cross::before{
            content: "";
            width: 30px;
            height: 2px;
            background-color: skyblue;
            position: absolute;
            top: calc(50% - 1px);
        }
        .cross::after{
            content: "";
            width: 30px;
            height: 2px;
            background-color: skyblue;
            position: absolute;
            left: calc(50% - 15px);
            top: calc(50% - 1px);
            transform: rotate(90deg);
        }
        input[type="file"]{
            display: none;
        }
    </style>
</head>

<body>
    <label>
        <input type="file" name="" id="file">
        <div class="uploadImg">
            <div class="cross"></div>
        </div>
    </label>
    <script>
        var file = document.querySelector("#file");
        var div = document.querySelector(".uploadImg");
        var cross = document.querySelector(".cross");
        file.onchange = function(event){
            var fileHandle = event.target.files[0];
            var reader = new FileReader();
            reader.readAsDataURL(fileHandle);
            reader.onload = function(event){
                div.style.background = `url(${event.target.result}) center/cover no-repeat`;
                cross.style.opacity = 0;
            }
        }
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/01. 浏览器的渲染流程/课堂代码/动画.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>

    <style>
      .ball {
        width: 100px;
        height: 100px;
        background: #f40;
        border-radius: 50%;
        margin: 30px;
      }
      .ball1 {
        animation: move1 1s alternate infinite ease-in-out;
      }
      .ball2 {
        position: fixed;
        left: 0;
        animation: move2 1s alternate infinite ease-in-out;
      }
      @keyframes move1 {
        to {
          transform: translate(100px);
        }
      }
      @keyframes move2 {
        to {
          left: 100px;
        }
      }
    </style>
  </head>
  <body>
    <button id="btn">死循环</button>
    <div class="ball ball1"></div>
    <div class="ball ball2"></div>
    <script>
      function delay(duration) {
        var start = Date.now();
        while (Date.now() - start < duration) {}
      }
      btn.onclick = function () {
        delay(5000);
      };
    </script>
  </body>
</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/14. IndexedDB实现跨标签页通信/课堂代码/index2.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>页面二</title>
    <style>
        table{
            border: 1px solid;
            border-collapse: collapse;
        }
        table td{
            border: 1px solid;
        }
    </style>
</head>

<body>
    <h1>学生表</h1>
    <table id="tab">
        <!-- <tr>
            <td>学号</td>
            <td>姓名</td>
            <td>年龄</td>
        </tr>
        <tr>
            <td>1</td>
            <td>謝傑</td>
            <td>18</td>
        </tr>
        <tr>
            <td>2</td>
            <td>张三</td>
            <td>19</td>
        </tr> -->
    </table>
    <script src="./db.js"></script>
    <script>

        function render(arr){
            let tab = document.querySelector("#tab");
            tab.innerHTML = `
                <tr>
                    <td>学号</td>
                    <td>姓名</td>
                    <td>年龄</td>
                </tr>
            `;
            let str = arr.map(item=>{
                return `
                    <tr>
                        <td>${item.stuId}</td>
                        <td>${item.stuName}</td>
                        <td>${item.stuAge}</td>
                    </tr>
                `
            }).join("");
            tab.innerHTML += str;
        }

        async function renderTable(){
            let db = await openDB("stuDB",1);
            let stuInfo = await getDataByKey(db, "stu");
            render(stuInfo);

            setInterval(async function(){
                let stuInfo2 = await getDataByKey(db, "stu");
                if(stuInfo2.length !== stuInfo.length){
                    stuInfo = stuInfo2;
                    render(stuInfo);
                }
            }, 1000);
        }
        renderTable()
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/17. Websocket实现跨标签页通信/课堂代码/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>页面一</title>
</head>
<body>
    <input type="text" name="" id="msg">
    <button id="send">发送信息</button>
    <script>
        // 建立 websocket 连接
        var ws = new WebSocket("ws://localhost:3000");
        var send = document.querySelector("#send");
        var msg = document.querySelector("#msg");
        send.onclick = function(){
            if(msg.value.trim() !== ""){
                ws.send(msg.value.trim());
            }
        }
        // 关闭窗口或者窗口刷新的时候
        // 要关闭当前的 websocket 连接
        window.onbeforeunload = function(){
            ws.close();
        }
    </script>
</body>
</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.16__js第一课《只用js在浏览器中完成三角形》/day-5/demo.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document</title>
  <style>
    p {
      width: 0px;
      height: 0px;
      /* border: 100px solid #fac; */
      /* border是复合属性 */
      /* border-top, border-left, border-bottom border-right */
      border-top: 100px solid transparent;
      border-left: 100px solid transparent;
      border-bottom: 100px solid #acf;
      border-right: 100px solid transparent;
    }
    .item {

    }

    #app {

    }
    /* 选择页面中 div 元素， 给他添加下面的这些属性 */

    /* 基础前端，如何利用一个元素画一个三角形 */
  </style>
</head>
<body>
  <!-- 画三角形 -->
  <!-- <div></div> -->

  <script>
    // 利用js选择页面中的元素，给他们添加样式。
    // DOM document OBject Model 文本对象模型
    // html中的元素到js中，变成 DOM对象

    // 利用js操作html元素，

    // tagName 标签名字，根据标签名获取元素，返回结果有一个，有多个 采取类数组（类似数组的数据结构）的方式进行存储。
    // var divs = document.getElementsByTagName('div');
    // var div = divs[0];
    //1. 把页面中的第一个div元素取出来了
     
    // 1. 创建一个div元素
    // 根据标签名创建元素
    var div = document.createElement('div');
    // 2.给div设置样式。

    // div.style.width = '100px';
    // div.style.height = '100px';
    // div.style.backgroundColor="#fac";
      div.style.width = '0px';
      div.style.height = '0px';
      div.style.borderTop = '100px solid transparent'; //border-top  borderTop
      div.style.borderLeft = '100px solid transparent';
      div.style.borderBottom = '100px solid #acf';
      div.style.borderRight = '100px solid transparent';
    // background-color 变成 backgroundColor 小驼峰

    // 3.把这个div元素放到页面中, 把div放到页面当中
    document.body.appendChild(div);
    // console.log(document.getElementsByTagName('body')[0]);
    // 


    // 队伍，12345

    // var arr = [1,2,3]
    // var a = arr[0]
    // document.getElementById();
    // document.getElementsByClassName();
    // console.log(divs);

    

    // var obj = {
    //   imgURL: 'xxx.jpg',
    //   price: '123',
    //   title: '睡衣',
    //   desc: '冬冷夏热的睡衣',
    //   addr: '有医保的线上'
    // }
    // obj.imgURL;
    // obj.price;
    // obj.desc;
    // obj.addr;

  </script>
</body>
</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.16__js第一课《只用js在浏览器中完成三角形》/day-5/demo1.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document</title>
  <style>
    body {
      width: 500px;
      /* border: 2px solid #fac; */
    }
    body > div {
      float: left;
    }
  </style>
</head>
<body>
  <script>
    // 利用js实现在页面中插入5个 100*100 红色的div

      
    for(var i=0;i<5; i++) {
      var div = document.createElement('div');
    // 2. 添加样式
      div.style.color="#fff";
      div.style.width = '100px';
      div.style.height = '100px';
      div.style.backgroundColor = 'red';
      div.style.marginBottom = '10px';
    // 新的：给元素添加内容
      div.innerHTML = '123';
    // 3.添加到body中
      document.body.appendChild(div);
    }
    // 1. 创建元素
    // var div = document.createElement('div');
    // // 2. 添加样式
    //   div.style.color="#fff";
    //   div.style.width = '100px';
    //   div.style.height = '100px';
    //   div.style.backgroundColor = 'red';
    //   div.style.marginBottom = '10px';
    // // 新的：给元素添加内容
    //   div.innerHTML = '123';
    // // 3.添加到body中
    //   document.body.appendChild(div);

      function create(val) {
        var div = document.createElement('div');
      // 2. 添加样式
        div.style.width = '100px';
        div.style.height = '100px';
        div.style.backgroundColor = 'red';
        div.style.marginBottom = '10px';
        div.innerHTML = val;
      // 3.添加到body中
        document.body.appendChild(div);
      }
      
  </script>
</body>
</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.16__js第一课《只用js在浏览器中完成三角形》/day-5/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document</title>
</head>
<body>
  <!-- js 第一堂 -->
  <script>
      // 原始值，与引用值。

      // 引用值的特点： 大小可变，引用的地址。
      // 原始值： 大小不变

      // 引用值：对象（{}, [],)
      // 原始值：1, '123', null, undefined, true,
      // 栈内存操作。
      var a = '123';  // 0x00001  '123'
      a = 1;  // 0x00002 1

      var b = {};  // 0x00003 {}
      //     b.name = '小丁'// 0x0004 name: '小丁'

      // js: 万物皆对象
      // null, undefined。

      // undefined 对应是原始值的空
      // null      对应的是引用值的空
     
      // console.log(typeof null); // object
      
      // 3600 除以 3600 得到的商 是小时 
      // 秒，不够一小时的秒， 秒 / 3600 = 整数（小时） 。。。。余数（不够一小时的秒）
      // 取余运算。timer 对 3600 取余
      var timer = 3932;   // 这个代表秒数
      var hour = parseInt(timer/3600);    // 根据上面的timer  求出 小时
      // 4/5=0....4  4%5
      // 不够一小时的秒，看看够多少分钟
      // 332
      var minute = parseInt((timer % 3600) / 60);   // 根据上面的timer  求出 分钟
      // 不够一小时，并且不够一分钟，
      var second = timer%60; // 根据上面的timer 求出 秒
      console.log(hour + "小时" + minute + "分" + second + "秒"); // 这里输出（1小时5分32秒

  </script>
</body>
</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.16__js第一课《只用js在浏览器中完成三角形》/day-5/demo2.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document</title>
</head>
<body>
  <script>
    for(var i=0; i<10; i++) {
      console.log(i*100+10000);
    }
  </script>
</body>
</html>
```

## 相关资料

- 浏览器的渲染流程.md
- 浏览器的组成部分.md
- 浏览器离线存储概述.md
- File API.md
- 浏览器缓存.md
- 笔记.md
- File API.md
- [test.txt](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-interview-browser-master_frontend-interview-browser-master_07.%20File%20API_File%20API%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_test~1f1b96d0.txt)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%9A%84%E7%BC%93%E5%AD%98_%E6%B5%8F%E8%A7%88%E5%99%A8%E7%BC%93%E5%AD%98Demo_.vscode_settings~d73a1d61.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%9A%84%E7%BC%93%E5%AD%98_%E6%B5%8F%E8%A7%88%E5%99%A8%E7%BC%93%E5%AD%98Demo_.vscode_settings~d73a1d61.json)
- [settings.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-interview-browser-master_frontend-interview-browser-master_07.%20File%20API_File%20API%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~34f4c759.json)
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[IndexedDB](/2026/12/05/duiyi/1729-interview-m05-006/) ｜ 下一篇：[浏览器缓存](/2026/12/05/duiyi/1731-interview-m05-008/) ➡️ ｜ 返回模块 ｜ 所属合集
