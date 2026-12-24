# threejs渲染器
> **合集**：数据可视化 ｜ **模块**：18 Three.js ｜ **阅读**：约 30 分钟 ｜ **篇目**：1451 / 2037

**导语**：Three.js 渲染器（Renderer）——**相当于电影放映设备**：控制放映位置、分辨率、颜色通道、渲染大小。本篇过一遍 **WebGLRenderer 的四个接口区别、全部构造参数、常用属性方法**。

## 本篇路线

- **四个接口**：**WebGLRenderer 是普遍使用的构造函数**；**带 renderTarget 标识的 = 含缓冲区的渲染器**（WebGLRenderTarget——渲染内容存缓冲区，取值直接从缓冲区取）；**不带的每次渲染重新绘制，直接渲染到页面**
- **构造参数（配置项）**：
  - **canvas**：画布——**页面已定义 canvas 就传进来；没定义会自动创建 canvas 标签但不会自动渲染到页面（要手动 appendChild）；页面有 canvas 就不用添加了**
  - **context**：上下文——**把渲染器附加到已有的渲染环境上**（已有设备，直接放图像）
  - **precision**：**着色器精度**——WebGL 篇讲过：顶点着色器默认 highp、片元着色器无默认要自己设 mediump；**三档 lowp/mediump/highp，默认 highp**；兼容旧设备用 mediump；一般不设
  - **alpha**：**颜色通道透明度，默认 false（只有 RGB）**；true 后**默认 a=0 全透明**——设画布颜色会看不到（显示白）
  - **premultipliedAlpha**：**预乘**——颜色叠加时做乘积运算（左乘），默认 true
  - **antialias**：**是否抗锯齿**——false 有锯齿；**实测开启后线条光滑，旋转时对比更明显**
  - **stencil**：模板缓存（至少 8 位；默认 true；性能优化项，设 false 肉眼无区别）
  - **preserveDrawingBuffer**：**是否保留缓存直到手动删除或被覆盖**——缓存相关都是性能优化（复杂图形一次渲染进缓冲）
  - **powerPreference**：提示用户代理什么配置适用——**不用管，default**
  - **depth**：**深度缓存**（3D 图形有厚度，每个点有深度）；对应还有深度缓存大小的配置
- **对象属性**：**domElement（直接拿到 canvas 元素）/ context / info（渲染过程信息对象，可打印）**
- **方法**：**clear / clearColor（清颜色缓冲区）/ clearDepth（深度）/ clearStencil（模板）——WebGL 里都有**；**compile(scene, camera)（编译信息，用来测试）**；**getContext**；**getPixelRatio（获取设备像素比）/ setPixelRatio（设置——一般设 window.devicePixelRatio；防止高分屏渲染模糊，按设备像素比调整 CSS 像素大小）**；**setSize（设置 canvas 大小——**直接在 canvas 身上加行间样式**）/ getSize**
- **实测**：getPixelRatio 换设备从 1 变 3
- **最常设置：antialias（抗锯齿，图像圆润）**

## 正文

### 一、构造与常用参数

```js
const renderer = new THREE.WebGLRenderer({
  antialias: true,          // 抗锯齿：最常用！
  alpha: false,             // 透明通道，默认关
  precision: 'highp'        // 一般不设，走默认
});
renderer.setSize(500, 500);
document.body.appendChild(renderer.domElement);
```

**antialias 对比实验**：不开——几何体边缘锯齿明显（旋转时更清楚）；开启——线条光滑。**alpha 开了之后画布默认全透明**，背景色看不到，按需开。

**canvas 参数**：页面里自己写了 `<canvas id="c" width="500" height="500">`，就 `new THREE.WebGLRenderer({ canvas: document.getElementById('c') })`——**不用再 appendChild**。

### 二、几个易混点

| 参数 | 作用 | 备注 |
|---|---|---|
| precision | 着色器精度 | 顶点默认 highp；片元必须自己指定（WebGL 裸写时） |
| stencil / depth | 模板/深度缓存 | 性能优化项，默认 true |
| preserveDrawingBuffer | 保留缓冲 | 复杂场景一次渲染多次取用 |
| setPixelRatio | 设备像素比 | **高分屏必设**，否则模糊 |

**setSize 的副作用**：它**直接在 canvas 元素上加行内宽高样式**——你在 CSS 里设的尺寸会被覆盖；想用 CSS 控制位置（如 `margin: 0 auto` 居中），**记得 canvas 是 inline 元素，先 display: block**。

### 三、调试利器

```js
console.log(renderer.info);            // 渲染过程信息（drawcall 等）
console.log(renderer.getPixelRatio()); // 当前像素比（换设备 1 → 3）
renderer.compile(scene, camera);       // 预编译，测试用
```

**一句话收尾**：日常开发 90% 情况只需要 **antialias + setSize + setPixelRatio** 三件套。

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本堂课来了解一下渲染器。 那渲染器在 Three.js 里面充当了一个渲染页面的一个角色？ 那可以先想象一下，一个电影放映的一个过程。 渲染器其实充当就是这个放映的这个设备？
那放映的设备，可以，放映的设备它控制了哪些功能？ ，首先，放映的一些设备，在电影院里面，放映的设备它。
## 第一点，它要控制的是，可以控制的是放映的位置？
放映的位置，我应该渲染到这一个大屏幕上的哪哪个位置，是可以控制的？ 那第二点？
## 第二点是不是分辨率？
还记得上学的时候，在放那个幻灯片的时候，那个投影是不是可以调分辨率的？ 那这个我也是可以调节的。
## 然后还有还可以设置什么？
是不是还有一个颜色通道？ 通道，那这个颜色通道是指什么？ 您可以想一下，你之前在学校里面，在放幻灯片的时候，放投影的时候，那个页面展示出来那个投影，有的时候它就是发蓝，有的时候发黑？ 那个就是颜色通道的一个问题。
那这都是这个设备都可以来设置的？ 那除此之外，还可以设置什么？ 还可以设置一个方样的一个大小？ 放。
影，就是渲染的大小？ 渲染的大小，也就是最后要渲染到这个屏幕上的一个一个大小？ 渲染到屏幕上的大小，那这些都是来设置的？ 现在能想到的是不是就是这些？
现现在能想到这些，那的渲染器，也就，渲染器也可以，的渲染器也是可以来操作这些。 值的，也是可以来操作这些值的。 也是有属性可以进行操作的。 那接下来就来看一下这个渲染器它是如何进行配置这些属性的，好吧？
那可以回过头来看一下的这个渲染器的一个接口？ 找一下，renderer？ 渲染器，找一下，这里在这儿，在这儿？ Web G R Renderer。
可能有一些在看渲染器的这个接口的时候。 这一部分文档的时候，发现这块有四个？ 四个接口，那这四个接口有什么区别？ 来简单的先来说一下他们四个的一个区别。
WebGL render这个就是普遍使用的一个渲染器的一个构造函数，一个构造函数。 那上面这些，上面这些，只要它是有这个render target。 这样的一个标识的，只要是有 render target 的这样的标识的，它都代表是含有缓冲区的，含有缓冲的、缓存的、含有缓存的一个渲染器，都是含有缓存的一个渲染器。 你可以看一下，这是一个缓冲区？
就是 render ，WebGL render target 它是一个缓冲区，看到了吧？ 那，也就是说，它会把这个渲染的一些。 一些内容，都存到你这个缓冲区当中去，都存到你的缓冲区当中去。
## 然后取值的时候，取一些样式的时候，都可以直接从缓冲区里来取
而这个 render ，render 它是每一次，在渲染的时候，它是重新的去绘制的。 它是你在写你的代码的时候，在你写你代码的时候，它每次绘制的时候都是重新的去绘制，并不是从缓冲区里头去取了，能理解吧？ 它是直接渲染到的这个页面上去的。 ，那这是这四个的一个区别。
## 然后再来说一下这个 renderer，它身上的这些属性分别都有哪些？
它是一个构造函数？ 之前在用的时候，直接是用 new 关键字来构造的？ 直接里面没有传任何的参数，直接来构造出这样的一个渲染器？ 那其实，这个构造函数， renderer webgl renderer 这个函数，它还是可以传入一些参数的。
那它所传的这个参 数其实就是对的这个设备，对要渲染到这个页面上的一个配置。 那要渲染到页面上的这个配置都需要你配置哪些？ 就是哪些你可以控制？ 就是刚才总结的这些，可以吧？
## 总结的这些
那放置的位置，这个是可以动态的，可以修改它的一个位置？ 可以通过 renderer 啊渲染器身上的一些方法来来定义啊来定义。 那再一个来看。 看一下它的一个配置项吧，来一个来看看一下它的配置项。
它的配置项里面有第一个是canvas，这个canvas代表的是最终渲染到渲染出来，会把这个渲染出来的这个图像啊放到一放到一个canvas里面，一个canvas画布里面。 那，这个canvas其实就是设置这个画布的。 如果你页面上自己已经定义了这样的一个标签了，covers这个标签的话，就可以直接把这个covers拿过来。 那如果你要是没有定义的话，你就可以不用传这个参数。
那这个参数它就会自动给你创建一个covers标签，会给你自动创建一个标covers标签。 但是它这这个covers它只是会给你创建一个covers标签，它并不会去给你把。 自动的，它并不会自动的把这个 covers 渲染到你的页面里面去。 那如何？
如果要是想要把这个图像渲染到的页面里面去的话，是不是就需要，你手动的动态的去添加这个 covers 的这个标签儿？ 那如果你页面里面有这个 covers 的标标签儿的话，就不需要再去手动去往页面里面添加了。 直接先获取一下那个 covers 标签儿，然后传递这个 covers 这个属性。 进就可以了，好吧？
那这是 covers ，然后第二个参数这个 context 啊 context 啊 context 的代表的是你这个上下文？ 它的一个英文单词的一个含义是上下文对象？ 上下文。 那它是用来将你这个渲染器附加到已有的渲染器身上的，就是说如果你页面里面已经有了一个渲染器了，是可以往里面渲染的。
可以往里面渲染的，也就是说，就相当于什么？ 就相当于你在放置一个影片的时候，放置一个电影的时候，如果你已经有这个设备了，你已经有放电影的一个设备了，我直接把这个把我的图像放到我这个设备里面，是不是就可以了？ 我不需要自己再去买一个设备了？ ，这就是这个功能，就是这个 context 功能。
那再接着往下，再接着往下就是下一个 precision？ prec precision。 ，它代表是着色器的一个精度，这个指，这个单词是不是比较熟悉？ 在的 Web G R 里面，在我讲着色器那一部分，是不是说过？
说过这个精度的一个问题？ 每一个着色器都有一个精度的。 那这个顶点着色器，它的精度默认是 High？ High 代表是高精度的。
那这个片元着色器，它是没有一个默认精度的，所以在写这个片元着色器的时候，在写。 在用WebGL这块片源着色器的时候，是不是就需要你自己去设置一下这个着色器的一个精度？ 那时候设置的是中精度的？ ，中度的。
那在这里，在这里，在three点js里面，的渲染器里面，也可以在渲染器的这个构造函数里面去传入这个值，这个值，它会把这个值作为着色器的一个精度，可以吧？
## 然后这个值它
默认是HAP，就是默认是高精度。 那如果，如果，你想兼容一些其他的一些比较老一点的设备的话，或者是一些显示器，或者是你的电脑并不是很好的一些设备的话，可以用中精度的，可以用中中精度的。 你可以看一下这里，它有一个介绍，可以简单来看一下。 那这里面有一些什么避免的，可你要避免的一些事情？
还有这些，你要保留的一些事情和比较好的一些事情，就是这个属性可以设置的？ 那，一般来说啊现在啊用高精度就可以了，所以这个属性可以不用去设置，它会用默认的就可以了。 那如果你想要哦兼容一些比较哦设备比较旧的啊设备比较旧的。 就可以把它改成这个 medium？
这怎么的？ med medium 是这么读的吗？ ，我的英文发音不是很准，可以去查一下？ ，就是这个中景度的，可以设置一下中景度，好吧？
## 然后再接着下一个 alpha，还有这个下面这个，这两个参，这两个属性啊，primitive
不，是这么读的吧？ 不，什么 alpha ？ 这两个值其实设置的都是一个颜色通道的一个问题。 它默认的一个颜色通道它只有 RGB ，它没有一个 A 没有透明度，没有透明度的，也就是这个 alpha alpha 它的默认值为 false，代表是它是没有这个透明度的。
那如果你希望把在 covers 身上加上这个透明度的话，就需要给它改成 true ，改成 true。 那如果改成处的话，它有会有一个问题，就是你在渲染这个页面的时候，默认的 a 值它都会是零，默认的 a 值都是零，也就都是透明的。 所以你可能你在设置这个颜色的时候，你在设置这 colors 的画布的一个颜色的时候，可能你就看不到这个颜色了，它显示的都是白色？ 因为它是透明的？
所以，这里你可以给它设为 false，你可以给它设为处，但是，看你自己的一个需求了？ 看你自己的需求了。
## 然后在下面这个还有一个 alpha？
这个 alpha 代表的是你这个颜色是否有这个预乘？ 这个单词叫预乘的一个意思。 什么是预乘？ 就是如果你有颜色叠加的话，它会进行一个颜色乘积的一个运算，颜色乘积的一个运算，它是左乘，能理解吧？
就是说这个颜色，之前是不是也说颜色你也可以用这个向量表示？ 或者用矩阵表示都可以。
## 然后它就可以进行这样的一个向量乘积或者颜色乘积，对矩阵乘积，它会进行一个左乘，能理解吧？
左乘，这就是一个颜色叠加的一个问题。
## 然后它默认是处，就是如果你有颜色叠加的话，它会进行这个颜色的一个乘积的一个运算啊
## 然后再接着就是下面这个呃是呃这个怎么读？
安。 colors，我也不知道怎么读，自己回去查一下，可以吧？ ，这个是这个属性，这个属性它是代表的是否执行抗锯齿。 那什么是否执行抗锯齿？
锯齿，其实就是，如果它要是为false的话，代表是不执行抗锯齿？ 那也就是说在绘制一个图像的时候，它可能就会有一一些个锯齿。 这个锯齿，我这么说可能你没有什么太大的一个印象。 一会儿来试一下，可以吧？
来试一下。 ，现在来试吧。 现在来试，可以吧？ 来传递这样的一个参数。
现在来看一下现在的一个效果是什么样子。 这是上一堂课的一个代码，直接打开一下，打开一下。 你看它现在是这样的一个效果，看到了吧？ 这样的一个效果。
## 然后你可以看一下，我再给它加上这个属性
OK，叫I怎么拼的了？ 我给它拿过来，可以吧？ 。 这个，这些属性，如果你记不住不要紧，我都没记住？
讲这么讲，我都没记住。 你这个只只要你知道的，你知道有这么一个功能，然后自己去查一下这个文档就可以了。 这个来看一下，刷新，你可以看到感觉有一点点的区别，什么区别？ 你可以发现我加上这个值之后，它有点光滑了？
你看每一条线都很光滑。 你看我再不给它加，我不加这个值，我刷新一下，你发现它会有一点点锯齿，看到了吗？ 这里都会有锯齿的吧？ 你旋转，尤其旋转的时候，你看到的更清晰？
给它加上之后，它就不会有这样的一个锯齿了，看到了吧？ 它又没有那样的一个锯齿了！ 这就是抗是否抗锯齿？
## 然后再接着，也同时设置设一下这个 covers，还有这个呃还有啥？
还有这个 alpha，可以吧？ 都试一下，先设一个 covers。 如果的页面里面有 covers 的话？ 我说如果有。
covers的话，就可以用这个covers？ covers，我给它设一个id o c n v s，可以吧？
## 然后我给这个covers设一个高度，一个宽度h e i g h t，高度五百，宽度五百
我这块设置完了之后，我下面这个渲染器这设置大小是不是也应该改一下？ 直接改成五百就行了。 五百，可以吧？
## 然后可以把这个 all covers 拿过来
我在前面先定义一下这个 all covers 吧。 我一个 all covers？ 等于 document 点 get element by id all covers c a n v s？ OK，可以看一下效果。
其实是一样的。 刷新一下，你看？ ，你可以看到我现 现在是不是就渲染到的 covers 身上了？
## 然后你可以看一下我这块儿，如果再改回到我刚才的那个效样式，把我这个大小、宽度、高度，我再给它改回去
我把这个先 copy 一遍，然后我给它改回去。 我把这个大小改回去，OK。
## 然后我这里，注意一下，把这个哎
把这个 covers 再给它复制上？
## 然后再来看一下它现在的一个效果啊
你可以看到现在还是这样？ 可以看一下 covers 的一个大小。 来，可以看一下 covers 大小，covers 大小。 ，你发现我这块用完这个 set size 之后，set size 之后，我 covers 大小是不是变化了？
它不是原来的这个五百了？ 就是因为这个 set size ，它直接是在这个。 covers，身上添加的这个样，这个大小可以吧？ 它是在这个标签身上添加的行间样式。
能跟上吧？ 那这是这个。 那如果这里面covers有大小的话，就不需要再去设置这个covers的一个大小了？ 这就是这个covers，就可以设置这个covers的一个渲染的一个画布的位置？
渲染的画布，那这回是不是就可以定义这 covers 的一个位置了？ 我现在就可以通过 CSS 来操作这 covers 的一个位置？ 也就是渲染区域的一个位置。 直接来给这个 covers c n c a n v s 给它加个 position，不用先不加 position 了，来个 margin 零 auto 左右居中。
可以看一下是不是它左右居中了？ 没有？ 我没有给它设置宽度？ 给它设置一个。
宽度，宽度五百像素，高度五百像素，可以看一下，刷新一下。 ，好像没设置上，是不是？ covers margin 好像不好使？ 给它来一个 display block block，看一下，刷新一下，这回是不是可以了？
刚才为什么不好使？ 就是因为 covers 这个元素它本身是一个 inline blocks 语。 inline block的一个元素？ 怎么来测试它是不是inline block？
我给它加一个span标签儿，你可以看一下。
## 然后我把这个block注释掉，可以吧？
刷新一下，你可以看到它俩是不是并列了？ 它俩并列了，所以然后我这个canvas是不是还可以设置宽高？ 所以这个canvas，它是一个inline block的一个元素，行行级块元素？ OK吧？
那这是这个。 这是这个 covers ，然后可能还有会发现一个问题，什么问题？ 你可以发现我这个 covers 明明 covers 在上面，span 在下边，它为什么 span 上前面去了？ 为什么 span 上前面去了？
这是因为在这个 web 在 three 点 js 里面，它是会把你这个 covers 给你剪切这个元素给你剪切下来。
## 然后，放在当你渲染的时候，当你渲染的时候，再给它添加
你看我这块是不是也给它 document 点这个 append child 了？ 我直接给它拿过来了，看到了吗？ 这是给它拿过来了。 我如果没有这句话的话，再来看它是不是就可以就换过来了？
这还是这个问题，就是，如果你加上 covers 的话，这两句都可以不用添加了？ 这两个功能就不用添加了，因为这两个功能跟我直接。 操作 covers 好，直接在页面上写 covers，它俩的效果是一样的？ ，所以注意这一点，就是如果你这块要是页面上有 covers 的话，就不需要再去添加 covers 了？
不需要再去渲染 covers 了。 OK，这就是 covers ，然后再接着往下，再来看还有什么？ ， context， context 现在没有办法试，就是这个是已经渲染到。 已有的渲染器当中？
现在只有一个渲染器，所以这个现在没有这样的一个值。 那这样没有的话，就等到什么时候有这样的一个需求的时候，再直接拿过来用，可以吧？ 再拿过来用，再测试。 OK，然后再接着这 position？
position 可以设置一下，你可以看一下有什么效果？ 应该是没有任何的一个效果的。 m m e d i m e d i u m p？ 可以看一下。
啥现象？ 好像感觉没有太大的一个效果？ 其实，这就是一个分辨率，也不不是不能说分辨率，就是这个精度的一个问题。 就是在计算的时候，着色器在计算的时候，它会把你的这个啊啊你的这些数据？
你的这些像这个顶点的一个位置，进行一些运算？ 当我这个动画执行一些动画的时候，都会有一些视图的一个矩阵，然后进行一个运算？ 视图矩阵或者投影矩阵，然后都需要。 用这些东西进行运算的。
那这些运算的话，的一个精度是多少？ 它这个就是分为这么三档啊：一个是低精度，一个是中精度，还有高精度。 它默认是一个高精度的值，默认是一个高精度的值。 那你这块儿我刚才也说了，如果你要是想兼容一些这个啊低啊这个啊设备比较老的啊这种设备的话，你可以用一个中精度的？
## 然后再接着往下，再接着往下，就是这个 alpha alpha
刚才啊没有说？ alpha。 那这个 colors 它是不包含，在这个 three 的加 s 里面这个 colors ，它是不包含这个 alpha 这个通道的，这个颜色通道的。 那如果你想让它给它加上这个 alpha a，这怎么拼？
a l p h a？ a l p h a alpha 。 如果你想给它加上的话，直接给它设置这个 alpha 为 true 就可以了。 这回来看一下效果，你可以发现这黑色都没了？
为什么黑色没了？ 因为它的一个 alpha 这个通道它默认值为零了？ 这个默认值为零了，零的话是不是就是透明的？ 透明的，那一透明黑色一透明，是不是就变白了？
任何颜色一透明，是不是就没了这个颜色？
## 然后再接着就是下面这个，啊
是否假设颜色有这个预成？ 可以给它写一下。 现在应该没有任何的一个效果，因为我没有颜色的一个渐变？ ，来个false，没有颜色的渐变，所以这个，但是你还是会有一点点感觉的，看到了吗？
预成和没有预成的话，你还是会有一点感觉的吧？ 它的颜色是不是有有的地方是不一样的？ 看到了吗？ 如果你不进行这个预成的话，它就会直接拿过来拿。
拿过来的话，这个颜色就会有一点点的啊误差，误差。 你可以看，我不给它加这个的话，你看它的颜色就很均匀？ 这就是这个啊这个颜色预成这个属性，这个属性。 那可能会有就问，呦，有会问，为什么我不加这个，不让它不让它做乘积的话，它为什么会这样的一个效果？
这就是一个颜色渐变的一个。 问题了，颜色界面的一个问题。 的颜色块儿，可以看一下颜色块儿的一个问题。 你可以查一下颜色块儿。
找一下，这，我看一下，找找一个图，哪个图比较更接近？ 的颜色其实它是一个类似于立方体的一个样子，它是一个立方体，然后每一格的颜色，你看就像，这还不不完全准确？ 没有？ 可以搜一下RGB，颜色空间，可以看一下，找一下图片，在这儿，刚才的这个。
看一下，这个图，可以看一下这个图。 的这个 RGB 的颜色空间，它是一个空间立方体的一个样子，空间立方体的样子。 这边是绿的，到这边是绿的，然后这面是红色的，这块是蓝色的。 所以，它是通过这样的一个空间进行一个叠加，颜色叠加？
颜色叠加。
## 然后可以看一下现在的这个效果，它为什么会出现这样的一个变化的颜色？
因为每个面每个面的颜色。 是不是都是绿色？ 它怎么做到的？ 就是因为给它设置绿色之后，它是不是有叠加？
每个点的颜色都叠加了？ 颜色一叠加之后，它又不知道取谁了，能理解吧？ 它又不知道取谁了，然后它就随便取一个值，取一个最近的一个值，取一个最近的一个值。 那取一个最近的一值之后，它就会发现不是蓝色就是红色？
你可以，这是一个立方体的一个空间，它里面很多块的，所以它。 它可能就是不是蓝色就是绿色，有也有可能是其他的一个颜色？ 所以，啊与它本身的这个绿色会有一点点的一个区别，所以看到的这个边框它会有这样的一个颜色。 OK吧？
那这是这个颜色左乘。 那如果你这个颜色进行一个乘积之后，左乘之后，可能啊它就是用啊偏向更加偏向更最接近的这个颜色？ 左乘之后，它又更加偏向这个你设置的这个颜色了。 OK吧，然后这是这个这几个属性？
再过来看一下，刚才还有什么没有说？ 再接着往下，这块还有一个绘图缓存的一个模板缓存？ ，这是是否只有至少有一个八位的模板缓存？ 那这个也是一样的，就是。
你是否想要让这个绘图形？ 你在绘制这个图形是否需要有一个缓存？ 如果你想要有的话，你就可以给它设置为处； 如果不想要有的，就是为 false 。 那一般它的默认值为处？
为什么默认值为处？ 就是在绘制一个图形的时候，你是不是希望它一直存在的？ 你，不能说一直存在，你是希望它是在渲染的时候它会存在？ 那就需要给它来这样的一个缓存。
你可以给它设置一下。 那你看，我给它设置成 force 有什么效果？ 其实这都是性能优化的一个一个问题了。 可以看一下，我如果给它来个 force 刷新，没有任何的一个区别？
你可以看一下，感觉有区别吗？ 好像没有太大的一个区别？ 没有太大的区别。 那这个属性其实用来就是这个，性能优化的一个问题，性能优化的。
## 然后再接着往下，就是这个哦
下面这个属性，perceive drawing buffer？ 是否保留缓存直到手动删除或被覆盖？ 啊，这也是缓操作缓存的？ 上面这是，是否需要这样的一个缓存？
那下面这是你，是否保留这个缓存？ 是否保留这个缓存？ ，如果你需要的话，就可以给它置为处？ ，你可以看一下，至于缓存这一部分的啊问题。
是不是都是性能优化的一个问题？ 你可以想一下，之前在讲WebGL的时候，说这个，在说缓存的时候，是不是都是？ 如都是因为，如果这个页面，如果页面有很多复杂的一个图形的话，出现这种缓存，或者是这种那个缓冲区，是不是更加好一点？ 更加友好一点，这样的话就不需要每一次都去渲染了？
只需要一次性的渲染到的页面上去？ ，这是这个缓冲啊缓存，这是缓存，还有这个缓冲区。
## 然后再接着往下，就是这个嗯，power prefer prefer呃不是这 preference？
是这么读吗？ 怎么感觉读错了？ Preference preference ，power preference 它代表的是提示用户代理怎样的配置更用。 更适用于当前的 Web G R 环境，这个你可能看不懂，这个你就直接不用管它了，可以吧？
这个不用不需要太管它了，一般就是直接来个 def default 就可以了，好吧？
## 然后下面这个 depth 代表的是这个深度缓存，就是呃在绘制一个三 D 图形的时候，是不是需要这样的一个深度缓存？
因为。 ，在是，在配置，在绘制一个三D图形的话，它是有一个厚度的，有一个深度的？ 那这个深度就希望它可以有一个缓存，因为不同的点，可能有很多个点？ 那每一个点它都有这样的一个深度的话，是不是就需要有这样的一个缓存？
这是这个depth，然后再接着就是这个下面这个也是对深度的一个进行，对深度的一个缓存的一个操作。 那其实这两个。 都是对深度缓存的一个操作，只不过一个是操作是否含有是否有这个缓存，另一个是操作的是这个缓存啊啊缓存的一个大小啊缓存的一个大小，就跟上面这个上面这个绘图缓存是一样的，只不过上面这是绘图的？ 下面这个是这个对于深度的一个缓存，这是他们。
的一个区别，然后简单的了解一下，有这么几个参数，可以吧？ ，简单了解一下，有这么几个参数。
## 然后除了这些之外，在这个对象身上，你构造出来的这个对象身上，它还有一些属性，还有一些属性可以来用
像刚才说的这个 size size？ 可以看一下 size size，也可以来直接设置的。 size size 这是一个方法？
## 然后还有什么？
dom element ，dom element 就直接获取到这个 canvas 元素了。 可以吧？ 直接获取到canvas元素了。
## 然后这个context获取的是那个呃，使用你这个
等会儿我看一下。 context渲染器默认使用这个，HTML canvas element context从这个到获取渲染环境。 这个说白了就是获取刚才传过来的这个context？ 说白了就是获取那个。
## 然后再接着啊，再接着往下，再来看还有啥？
就是再接着往下，应该就是。 内容，这块儿有个这个 info？ 这个 info，这个 info 是一个对象，它顶上写一个对象，包含了有关图形，把内存和渲染过程的一系列系统的信息？ 这就是其实就是一个渲染器的一些信息。
你自己想写你就可以写，不想写你就可以不用？
## 然后再接着往下，再接着往下就是方法这一部分，比较用的比较多
方法应该就是啊清。 ，这个初始化，如果初始化这个着色器的时候，希望让它把它的一些颜色，着色器的一些颜色缓冲区，给它清理一下，就可以用 clear 或者 clear color ，是这些，在 Web GL 里面是不是也有？ 也有。
## 然后再接着就是 clear d clear depths，代表是清除这清除这个深度的一个缓存？
## 然后这个 clear state stateful 是这么读的吧？
它代表是这个清除模板缓存。 ，然后 clear 它给的，它其实清除的就是一个这个渲染器的一个缓存，渲染器的一个缓存。
## 然后再接着往下，再接着往下 compile 这个方法 compile 这个方法其实就是获取这个呃编译的一些呃信息，一些信息
编译的一个信息，你可以自己一会儿去打印一下，可以吧？ 可以在这里打印一下先。 console点log render零二点compile pile？ 可以看一下是什么？
刷新，刷新，好，可以看一下，在这里面它打印的，我这是打印的哪个？ 我看一下。 ，打印的是一个 function？ ，执行一下这个，看它返回的是什么？
刷新，报了个错，i d is not defined。 看一下这个怎么用？ compile ，里面 compile 这是方法？ ，编译的这个方法，然后里面传一个场景，传一个那个传一一个场景？
scene。 C EN E，还有一个相机，C REM E这就是用来测试的？ 它就是用来测试的，编译的一个信息。
## 然后再接着往下，往下看一下，往下还有啥？
往下，get context获取这个当前的外部G R环境。
## 然后还有下面，这个，get pixel ratio代表的是获取设备的一个像素比
在这个。 ，在这 Canvas 不是不能说 Canvas ，在的这个 three 点 js 的这个 renderer 身上，这个渲染器身上，可以获取到这个渲染设备像素比。 那既然它有设获取，是不是就应该有设置？ 没错，下面是有一个设置的，有一个叫 set ，看 set 。
pixel，pixel，这么读的话，pa pixel ratio？ ratio代表的是设置这个像素比。 那一般设置这个像素比跟设设备的一个像素比是一样的。 那设备像素比怎么来设置？
是不是就设置这个，the这怎么读的了？ 来设置一下吧，先。 ，在这里，来render，r e n d e r，r点儿。 它？
有一个 device window 点 device d e v i c device pixel ratio？ pixel ratio 是不是？ 就直接给它设置一下就行了那这个属性用来做什么？ 这个属性就是为了防止，如果你这是一个高啊高分辨率的一个显示屏的话，它的一个啊样式会有所这个有所影响？
渲染出来的效果有所影响，会模糊的一个效果。 那如果给它加上这个这一句话的话，它会根据你这个设备的一个像素比进行去改变这个里面的一个像素的一个像素比？ CSS像素的一个大小。
## 然后再接着往下看一下，还有什么？
还有个 set size？ CSS 或设置这个 covers 的一个大小，它就是调整 covers 的一个大小。
## 然后还有 get size 吧，上面有 size 就应该有 get 啊
get size 就是获取现在的 covers 的一个大小。 那这就是这个渲染器这一部分？ 渲染器这一部分，渲染器可以再打印一下这个 render 点 get pixel p i x e l ratio a t i o，可以看一下。 嘿，是不是给你打印出来了？
返回了？ 一点一。 给它切换一下设备，刷新一下。 三，可以吧？
这是三？ 是这个？ OK吧？ ，以上就是这个渲染器这一部分内容。
那渲染器这一部分，最常设置的其实就是，来最常设置的就是这个colors？
## 然后还有这个，这个字，这个怎么读？
我搜一下，查一下，这个怎么读的？ Ctrl V一下，听一下。 Anti-alias, anti-alias,？ Anti-alias, anti-alias代表是否平滑？
抗锯齿，抗锯齿，它会看起来你的图像啊比较圆润？ OK，那本堂课就先到这儿。 啊具体啊具体来使用这个渲染器的时候，到时候再啊再做一些小的。 demo或者小的项目的时候，再来详细来说，好吧？
那本堂课就先到这儿。 本堂课就是主要就是让了解一下渲染器里面的一些功能，好吧？ 那下一次。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson3.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>渲染器</title>
    <style>
        #oCanvas {
            /* margin: 0 auto; */
            /* width: 100%;
            height: 100%; */
            /* display: block; */
        }
    </style>
</head>
<body>
    <canvas id="oCanvas" height="500" width="500"></canvas>
    <span>skajdfasdf</span>
    <script src="./three.js"></script>
    <script>
         var oCanvas = document.getElementById('oCanvas')
        // 创建场景
        var scene = new THREE.Scene();
        // 创建相机   远景相机  和 正交相机
        var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 100, 1000);
        // var orgCamera = new THREE.OrthographicCamera(window.innerWidth / -2, window.innerWidth / 2, window.innerHeight / 2, window.innerHeight / -2, 100, 1000);
        // 渲染器 
        // 1. 放映的位置
        // 2. 分辨率
        // 3. 颜色通道
        // 4. 渲染的大小
        var renderer = new THREE.WebGLRenderer({
            canvas: oCanvas,
            antialias: true,
        });
        renderer.setPixelRatio(window.devicePixelRatio);
        console.log('===', renderer.compile(scene, camera), renderer.getPixelRatio())
        // renderer.setSize(window.innerWidth, window.innerHeight);
        // document.body.appendChild(renderer.domElement);
        // 创建几何体
        var geometry = new THREE.BoxGeometry( 100, 100, 100 );
        // 材质
        var material = new THREE.MeshBasicMaterial( {color: 0x0fff00} );
        var cube = new THREE.Mesh( geometry, material );
        scene.add(cube);
        camera.position.z = 950;
        camera.up.x = -1;
        camera.lookAt(0, 100, 0)
        console.log(camera)
        function animate() {
            // console.log(cube);
            requestAnimationFrame(animate);
            cube.rotation.x += 0.01;
            cube.rotation.y += 0.01;
            renderer.render(scene, camera);
        }
        animate()

    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson/lesson3.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>渲染器</title>
    <style>
        #oCanvas {
            /* margin: 0 auto; */
            /* width: 100%;
            height: 100%; */
            /* display: block; */
        }
    </style>
</head>
<body>
    <canvas id="oCanvas" height="500" width="500"></canvas>
    <span>skajdfasdf</span>
    <script src="./three.js"></script>
    <script>
         var oCanvas = document.getElementById('oCanvas')
        // 创建场景
        var scene = new THREE.Scene();
        // 创建相机   远景相机  和 正交相机
        var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 100, 1000);
        // var orgCamera = new THREE.OrthographicCamera(window.innerWidth / -2, window.innerWidth / 2, window.innerHeight / 2, window.innerHeight / -2, 100, 1000);
        // 渲染器 
        // 1. 放映的位置
        // 2. 分辨率
        // 3. 颜色通道
        // 4. 渲染的大小
        var renderer = new THREE.WebGLRenderer({
            canvas: oCanvas,
            antialias: true,
        });
        renderer.setPixelRatio(window.devicePixelRatio);
        console.log('===', renderer.compile(scene, camera), renderer.getPixelRatio())
        // renderer.setSize(window.innerWidth, window.innerHeight);
        // document.body.appendChild(renderer.domElement);
        // 创建几何体
        var geometry = new THREE.BoxGeometry( 100, 100, 100 );
        // 材质
        var material = new THREE.MeshBasicMaterial( {color: 0x0fff00} );
        var cube = new THREE.Mesh( geometry, material );
        scene.add(cube);
        camera.position.z = 950;
        camera.up.x = -1;
        camera.lookAt(0, 100, 0)
        console.log(camera)
        function animate() {
            // console.log(cube);
            requestAnimationFrame(animate);
            cube.rotation.x += 0.01;
            cube.rotation.y += 0.01;
            renderer.render(scene, camera);
        }
        animate()

    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson1/lesson5.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>几何体-threejs中的几何体</title>
</head>
<body>
    <script src="./three.js"></script>
    <script>
        // 创建场景
        var scene = new THREE.Scene();
        // 创建相机   远景相机  和 正交相机
        var camera = new THREE.OrthographicCamera(- window.innerWidth / 2, window.innerWidth / 2, window.innerHeight / 2, -window.innerHeight / 2, 10, 1000);
        camera.position.z = 100;
        // 渲染器 
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        // renderer.setClearColor(0xffffff);
        document.body.appendChild(renderer.domElement);
        // 创建组
        var group = new THREE.Group();
        // 创建几何体
        var geometry = new THREE.CircleBufferGeometry( 50, 32 );
        var material = new THREE.MeshBasicMaterial( { color: 0xffff00, wireframe: true } );
        var circle = new THREE.Mesh( geometry, material );
        group.add( circle );
        var coneGeometry = new THREE.ConeBufferGeometry( 50, 50, 32, 1, true );
        var cone = new THREE.Mesh( coneGeometry, material );
        cone.position.set(-80, -80, 0);
        // cone.rotation.x = 90;
        group.add( cone );

        var cylinderGeometry = new THREE.CylinderBufferGeometry( 50, 50, 50, 32 );
        var cylinder = new THREE.Mesh( cylinderGeometry, material );
        cylinder.position.set(100, 80, 0);
        group.add( cylinder );
        group.position.set(0, 80, 0);

        var dodecahedronGeometry = new THREE.DodecahedronGeometry(50, );
        var dodecahedron = new THREE.Mesh(dodecahedronGeometry, material);
        dodecahedron.position.set(100, 300, 10);
        group.add(dodecahedron);
      

        // 
        var geometry = new THREE.BoxBufferGeometry( 100, 100, 100 );
        var edges = new THREE.EdgesGeometry( dodecahedronGeometry );
        var line = new THREE.LineSegments( edges, new THREE.LineBasicMaterial( { color: 0xffffff } ) );
        group.add( line );
        line.position.set(-200, 200, 0);
        var length = 120, width = 80;
        // 挤压几何体
        // 设置挤压的形状
        var shape = new THREE.Shape();
        // 
        shape.moveTo( 0,0 );
        shape.lineTo( 0, width );
        shape.lineTo( length, width );
        shape.lineTo( length, 0 );
        shape.lineTo( 0, 0 );

        var extrudeSettings = {
            steps: 1,
            depth: 16,
            bevelEnabled: true,
            bevelThickness: 5,
            bevelSize: 5,
            bevelSegments: 5
        };

        var geometry = new THREE.ExtrudeBufferGeometry( shape, extrudeSettings );
        // var material = new THREE.MeshBasicMaterial( { color: 0x00ff00 } );
        var mesh = new THREE.Mesh( geometry, material ) ;
        mesh.position.set(-350, 250, 0)
        group.add( mesh );



        scene.add(group)
        function animate() {
            // console.log(cube);
            requestAnimationFrame(animate);
            // cube.rotation.x += 0.01;
            circle.rotation.y += 0.01;
            cone.rotation.x += 0.01;
            cone.rotation.y += 0.01;
            cylinder.rotation.x += 0.01;
            dodecahedron.rotation.y += 0.01;
            dodecahedron.rotation.x += 0.01;
            line.rotation.x += 0.01;
            line.rotation.y += 0.01;
            mesh.rotation.x += 0.01;
            mesh.rotation.y += 0.01;
            renderer.render(scene, camera);
        }
        animate()

    </script>
</body>
</html>
```

**`frontend-threejs-master/frontend-threejs-master/lesson/lesson5.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>几何体-threejs中的几何体</title>
</head>
<body>
    <script src="./three.js"></script>
    <script>
        // 创建场景
        var scene = new THREE.Scene();
        // 创建相机   远景相机  和 正交相机
        var camera = new THREE.OrthographicCamera(- window.innerWidth / 2, window.innerWidth / 2, window.innerHeight / 2, -window.innerHeight / 2, 10, 1000);
        camera.position.z = 100;
        // 渲染器 
        var renderer = new THREE.WebGLRenderer();
        renderer.setSize(window.innerWidth, window.innerHeight);
        // renderer.setClearColor(0xffffff);
        document.body.appendChild(renderer.domElement);
        // 创建组
        var group = new THREE.Group();
        // 创建几何体
        var geometry = new THREE.CircleBufferGeometry( 50, 32 );
        var material = new THREE.MeshBasicMaterial( { color: 0xffff00, wireframe: true } );
        var circle = new THREE.Mesh( geometry, material );
        group.add( circle );
        var coneGeometry = new THREE.ConeBufferGeometry( 50, 50, 32, 1, true );
        var cone = new THREE.Mesh( coneGeometry, material );
        cone.position.set(-80, -80, 0);
        // cone.rotation.x = 90;
        group.add( cone );

        var cylinderGeometry = new THREE.CylinderBufferGeometry( 50, 50, 50, 32 );
        var cylinder = new THREE.Mesh( cylinderGeometry, material );
        cylinder.position.set(100, 80, 0);
        group.add( cylinder );
        group.position.set(0, 80, 0);

        var dodecahedronGeometry = new THREE.DodecahedronGeometry(50, );
        var dodecahedron = new THREE.Mesh(dodecahedronGeometry, material);
        dodecahedron.position.set(100, 300, 10);
        group.add(dodecahedron);
      

        // 
        var geometry = new THREE.BoxBufferGeometry( 100, 100, 100 );
        var edges = new THREE.EdgesGeometry( dodecahedronGeometry );
        var line = new THREE.LineSegments( edges, new THREE.LineBasicMaterial( { color: 0xffffff } ) );
        group.add( line );
        line.position.set(-200, 200, 0);
        var length = 120, width = 80;
        // 挤压几何体
        // 设置挤压的形状
        var shape = new THREE.Shape();
        // 
        shape.moveTo( 0,0 );
        shape.lineTo( 0, width );
        shape.lineTo( length, width );
        shape.lineTo( length, 0 );
        shape.lineTo( 0, 0 );

        var extrudeSettings = {
            steps: 1,
            depth: 16,
            bevelEnabled: true,
            bevelThickness: 5,
            bevelSize: 5,
            bevelSegments: 5
        };

        var geometry = new THREE.ExtrudeBufferGeometry( shape, extrudeSettings );
        // var material = new THREE.MeshBasicMaterial( { color: 0x00ff00 } );
        var mesh = new THREE.Mesh( geometry, material ) ;
        mesh.position.set(-350, 250, 0)
        group.add( mesh );



        scene.add(group)
        function animate() {
            // console.log(cube);
            requestAnimationFrame(animate);
            // cube.rotation.x += 0.01;
            circle.rotation.y += 0.01;
            cone.rotation.x += 0.01;
            cone.rotation.y += 0.01;
            cylinder.rotation.x += 0.01;
            dodecahedron.rotation.y += 0.01;
            dodecahedron.rotation.x += 0.01;
            line.rotation.x += 0.01;
            line.rotation.y += 0.01;
            mesh.rotation.x += 0.01;
            mesh.rotation.y += 0.01;
            renderer.render(scene, camera);
        }
        animate()

    </script>
</body>
</html>
```

## 相关资料

- [three.s.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_three.s~4d4d3c62.pptx)
- [threejs-demo1.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-demo1~88378937.pptx)
- [threejs-geometry.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-geometry~4d0867ab.pptx)
- [threejs-light.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-light~1c34eaec.pptx)
- [threejs-metrial.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-metrial~148eb003.pptx)
- [threejs-texture.pptx](../../materials/frontend-threejs-master_frontend-threejs-master_threejs-texture~c0370b25.pptx)

---

⬅️ 上一篇：[threejs透视相机和正交相机](3-threejs%E9%80%8F%E8%A7%86%E7%9B%B8%E6%9C%BA%E5%92%8C%E6%AD%A3%E4%BA%A4%E7%9B%B8%E6%9C%BA.md) ｜ 下一篇：[threejs渲染器补充](4-threejs%E6%B8%B2%E6%9F%93%E5%99%A8%E8%A1%A5%E5%85%85.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/visualization.md)
