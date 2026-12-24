# 数据可视化：ECharts、WebGL 与 Three.js

> 共 99 篇实录 ｜ [返回首页](../README.md)

可视化的层次是：**数据 → 视觉编码 → 渲染**。ECharts 负责前两层的自动化（把数值映射为位置、长度、颜色、面积），底层用 Canvas 渲染；WebGL 与 Three.js 则下沉到渲染层本身——GPU 上的可编程管线。合集的三条线正好构成从「配置化」到「编程化」的阶梯。

ECharts 系列覆盖：常用图表（柱/线/饼/散点/雷达/漏斗）的 option 结构、坐标系（grid/polar/geo）与 series 的组合、dataset 与数据转换、交互组件（toolbox/dataZoom/visualMap）、大数据量下的渐进渲染与采样优化。核心心法是把 option 当成「声明式 UI」：改数据不动结构，改结构才动 series。

WebGL 部分从图形学地基讲起：GPU 渲染管线的顶点着色器与片元着色器、缓冲区与着色器程序的装配流程、矩阵变换（模型/视图/投影）、光栅化与纹理采样。这一段是理解一切 3D 库的通行证——Three.js 场景里的每个 Mesh，最终都会被翻译成这些调用。

Three.js 系列把图形学封装成场景对象模型：Scene/Camera/Renderer 三件套、Geometry 与 Material 的组合、灯光系统（环境光/平行光/点光源）、动画循环与 OrbitControls 交互，最后落到 3D 展厅、数据大屏等实战项目。可视化岗位的面试常问「ECharts 性能优化」与「WebGL 为什么快」，这两篇合集里都有专门的推导。

## 精选必读（入门先看这 6 篇）

- [echarts介绍](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/01-echarts%E4%BB%8B%E7%BB%8D.md)（24 Echarts详细版）
- [WebGL之CPU与GPU](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/1-WebGL%E4%B9%8BCPU%E4%B8%8EGPU.md)（17 webgl）
- [WebGL之球体](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/13-WebGL%E4%B9%8B%E7%90%83%E4%BD%93.md)（17 webgl）
- [WebGL之圆柱体](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/14-WebGL%E4%B9%8B%E5%9C%86%E6%9F%B1%E4%BD%93.md)（17 webgl）
- [WebGL初识](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/2-WebGL%E5%88%9D%E8%AF%86.md)（17 webgl）
- [WebGL之点的绘制](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/3-WebGL%E4%B9%8B%E7%82%B9%E7%9A%84%E7%BB%98%E5%88%B6.md)（17 webgl）

## 学习路径

```mermaid
flowchart LR
    A["视觉编码原则"] --> B["ECharts option 体系"]
    B --> C["坐标系与组合图表"]
    C --> D["交互组件与大数据优化"]
    D --> E["Canvas 到 WebGL"]
    E --> F["着色器与缓冲区"]
    F --> G["Three.js 场景对象"]
    G --> H["3D 实战项目"]
```

## 知识全景

```mermaid
mindmap
  root((数据可视化))
    ECharts
      option 结构
      坐标系 grid
      series 组合
      dataZoom
      大数据渲染
    图形学
      渲染管线
      顶点与片元着色器
      矩阵变换
      纹理与光照
    Three.js
      Scene Camera Renderer
      Geometry Material
      灯光阴影
      动画循环
      模型加载
```

## 代表性示例（javascript，可直接运行）

```javascript
// Three.js 最小可运行场景：旋转的立方体
import * as THREE from "three";

// 1) 三件套：场景、相机、渲染器
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// 2) 物体 = 几何体 + 材质
const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0x4f7cff })
);
scene.add(cube);

// 3) 灯光：标准材质必须光照才可见
scene.add(new THREE.AmbientLight(0xffffff, 0.4));
const dir = new THREE.DirectionalLight(0xffffff, 1);
dir.position.set(3, 5, 4);
scene.add(dir);

camera.position.z = 5;

// 4) 动画循环：requestAnimationFrame 驱动
(function animate() {
  requestAnimationFrame(animate);
  cube.rotation.x += 0.01;
  cube.rotation.y += 0.01;
  renderer.render(scene, camera);   // 每帧一次 GPU 绘制调用
})();
```

## 学完本合集，你应该能回答

1. ECharts 的 option 结构里 series 与坐标系如何关联？
2. 大数据量折线图如何用 sampling 与渐进渲染优化？
3. WebGL 渲染管线的可编程阶段是哪两个？
4. 模型矩阵、视图矩阵、投影矩阵各解决什么变换？
5. Three.js 中 Mesh、Geometry、Material 的关系？
6. 为什么 requestAnimationFrame 比 setInterval 更适合动画循环？

## 合集目录

### 24 Echarts详细版（52 篇）

- [echarts介绍](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/01-echarts%E4%BB%8B%E7%BB%8D.md)
- [第一个Ecarts例子](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/02-%E7%AC%AC%E4%B8%80%E4%B8%AAEcarts%E4%BE%8B%E5%AD%90.md)
- [title组件](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/03-title%E7%BB%84%E4%BB%B6.md)
- [legend组件1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/04-legend%E7%BB%84%E4%BB%B61.md)
- [legend组件2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/05-legend%E7%BB%84%E4%BB%B62.md)
- [网格](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/06-%E7%BD%91%E6%A0%BC.md)
- [坐标轴1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/07-%E5%9D%90%E6%A0%87%E8%BD%B41.md)
- [坐标轴2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/08-%E5%9D%90%E6%A0%87%E8%BD%B42.md)
- [极坐标系](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/09-%E6%9E%81%E5%9D%90%E6%A0%87%E7%B3%BB.md)
- [雷达坐标系](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/10-%E9%9B%B7%E8%BE%BE%E5%9D%90%E6%A0%87%E7%B3%BB.md)
- [区域缩放1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/11-%E5%8C%BA%E5%9F%9F%E7%BC%A9%E6%94%BE1.md)
- [区域缩放2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/12-%E5%8C%BA%E5%9F%9F%E7%BC%A9%E6%94%BE2.md)
- [视觉映射组件-1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/13-%E8%A7%86%E8%A7%89%E6%98%A0%E5%B0%84%E7%BB%84%E4%BB%B6-1.md)
- [视觉映射组件-2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/14-%E8%A7%86%E8%A7%89%E6%98%A0%E5%B0%84%E7%BB%84%E4%BB%B6-2.md)
- [视觉映射组件-3](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/15-%E8%A7%86%E8%A7%89%E6%98%A0%E5%B0%84%E7%BB%84%E4%BB%B6-3.md)
- [提示框组件](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/16-%E6%8F%90%E7%A4%BA%E6%A1%86%E7%BB%84%E4%BB%B6.md)
- [坐标轴指示器组件](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/17-%E5%9D%90%E6%A0%87%E8%BD%B4%E6%8C%87%E7%A4%BA%E5%99%A8%E7%BB%84%E4%BB%B6.md)
- [工具栏](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/18-%E5%B7%A5%E5%85%B7%E6%A0%8F.md)
- [区域选择1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/19-%E5%8C%BA%E5%9F%9F%E9%80%89%E6%8B%A91.md)
- [区域选择2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/20-%E5%8C%BA%E5%9F%9F%E9%80%89%E6%8B%A92.md)
- [地理坐标系1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/21-%E5%9C%B0%E7%90%86%E5%9D%90%E6%A0%87%E7%B3%BB1.md)
- [地理坐标系2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/22-%E5%9C%B0%E7%90%86%E5%9D%90%E6%A0%87%E7%B3%BB2.md)
- [平行坐标系](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/23-%E5%B9%B3%E8%A1%8C%E5%9D%90%E6%A0%87%E7%B3%BB.md)
- [单轴](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/24-%E5%8D%95%E8%BD%B4.md)
- [时间轴](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/25-%E6%97%B6%E9%97%B4%E8%BD%B4.md)
- [图形元素1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/26-%E5%9B%BE%E5%BD%A2%E5%85%83%E7%B4%A01.md)
- [图形元素2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/27-%E5%9B%BE%E5%BD%A2%E5%85%83%E7%B4%A02.md)
- [日历坐标系](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/28-%E6%97%A5%E5%8E%86%E5%9D%90%E6%A0%87%E7%B3%BB.md)
- [数据集1-存储](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/29-%E6%95%B0%E6%8D%AE%E9%9B%861-%E5%AD%98%E5%82%A8.md)
- [数据集2-映射](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/30-%E6%95%B0%E6%8D%AE%E9%9B%862-%E6%98%A0%E5%B0%84.md)
- [拆线图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/31-%E6%8B%86%E7%BA%BF%E5%9B%BE.md)
- [柱状图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/32-%E6%9F%B1%E7%8A%B6%E5%9B%BE.md)
- [饼图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/33-%E9%A5%BC%E5%9B%BE.md)
- [气泡图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/34-%E6%B0%94%E6%B3%A1%E5%9B%BE.md)
- [涟漪气泡图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/35-%E6%B6%9F%E6%BC%AA%E6%B0%94%E6%B3%A1%E5%9B%BE.md)
- [雷达图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/36-%E9%9B%B7%E8%BE%BE%E5%9B%BE.md)
- [树图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/37-%E6%A0%91%E5%9B%BE.md)
- [矩形树图1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/38-%E7%9F%A9%E5%BD%A2%E6%A0%91%E5%9B%BE1.md)
- [矩形树图2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/39-%E7%9F%A9%E5%BD%A2%E6%A0%91%E5%9B%BE2.md)
- [旭日图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/40-%E6%97%AD%E6%97%A5%E5%9B%BE.md)
- [盒须图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/41-%E7%9B%92%E9%A1%BB%E5%9B%BE.md)
- [K线图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/42-K%E7%BA%BF%E5%9B%BE.md)
- [热力图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/43-%E7%83%AD%E5%8A%9B%E5%9B%BE.md)
- [平行坐标图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/44-%E5%B9%B3%E8%A1%8C%E5%9D%90%E6%A0%87%E5%9B%BE.md)
- [线图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/45-%E7%BA%BF%E5%9B%BE.md)
- [关系图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/46-%E5%85%B3%E7%B3%BB%E5%9B%BE.md)
- [桑基图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/47-%E6%A1%91%E5%9F%BA%E5%9B%BE.md)
- [漏斗图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/48-%E6%BC%8F%E6%96%97%E5%9B%BE.md)
- [仪表盘](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/49-%E4%BB%AA%E8%A1%A8%E7%9B%98.md)
- [象形柱图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/50-%E8%B1%A1%E5%BD%A2%E6%9F%B1%E5%9B%BE.md)
- [河流图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/51-%E6%B2%B3%E6%B5%81%E5%9B%BE.md)
- [总结](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/24%20Echarts%E8%AF%A6%E7%BB%86%E7%89%88/52-%E6%80%BB%E7%BB%93.md)

### 17 webgl（23 篇）

- [WebGL之CPU与GPU](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/1-WebGL%E4%B9%8BCPU%E4%B8%8EGPU.md)
- [webGL之平面回顾](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/10-webGL%E4%B9%8B%E5%B9%B3%E9%9D%A2%E5%9B%9E%E9%A1%BE.md)
- [webgl坐标系统](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/11-webgl%E5%9D%90%E6%A0%87%E7%B3%BB%E7%BB%9F.md)
- [webGL之立方体](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/12-webGL%E4%B9%8B%E7%AB%8B%E6%96%B9%E4%BD%93.md)
- [WebGL之球体](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/13-WebGL%E4%B9%8B%E7%90%83%E4%BD%93.md)
- [WebGL之圆柱体](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/14-WebGL%E4%B9%8B%E5%9C%86%E6%9F%B1%E4%BD%93.md)
- [WebGL初识](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/2-WebGL%E5%88%9D%E8%AF%86.md)
- [WebGL之点的绘制](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/3-WebGL%E4%B9%8B%E7%82%B9%E7%9A%84%E7%BB%98%E5%88%B6.md)
- [1-WebGL之绘制三角形](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/4-1-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E4%B8%89%E8%A7%92%E5%BD%A2.md)
- [2-WebGL之绘制线段](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/4-2-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E7%BA%BF%E6%AE%B5.md)
- [1WebGL之绘制矩形](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/5-1WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E7%9F%A9%E5%BD%A2.md)
- [2-WebGL之绘制矩形（二）](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/5-2-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E7%9F%A9%E5%BD%A2%EF%BC%88%E4%BA%8C%EF%BC%89.md)
- [1-WebGL之绘制圆](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/6-1-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E5%9C%86.md)
- [2-WebGL之绘制圆环](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/6-2-WebGL%E4%B9%8B%E7%BB%98%E5%88%B6%E5%9C%86%E7%8E%AF.md)
- [webgl之片元着色器绘图流程](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/7-webgl%E4%B9%8B%E7%89%87%E5%85%83%E7%9D%80%E8%89%B2%E5%99%A8%E7%BB%98%E5%9B%BE%E6%B5%81%E7%A8%8B.md)
- [webgl之纹理](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/7-webgl%E4%B9%8B%E7%BA%B9%E7%90%86.md)
- [1-webgl之数学向量](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/8-1-webgl%E4%B9%8B%E6%95%B0%E5%AD%A6%E5%90%91%E9%87%8F.md)
- [2-webgl之数学矩阵](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/8-2-webgl%E4%B9%8B%E6%95%B0%E5%AD%A6%E7%9F%A9%E9%98%B5.md)
- [1-webgl之图像平移](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/9-1-webgl%E4%B9%8B%E5%9B%BE%E5%83%8F%E5%B9%B3%E7%A7%BB.md)
- [2-webgl之图像旋转](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/9-2-webgl%E4%B9%8B%E5%9B%BE%E5%83%8F%E6%97%8B%E8%BD%AC.md)
- [3-webgl之图像缩放](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/9-3-webgl%E4%B9%8B%E5%9B%BE%E5%83%8F%E7%BC%A9%E6%94%BE.md)
- [4-webgl之复合变换（一）](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/9-4-webgl%E4%B9%8B%E5%A4%8D%E5%90%88%E5%8F%98%E6%8D%A2%EF%BC%88%E4%B8%80%EF%BC%89.md)
- [5-webgl之复合变换（二）](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/17%20webgl/9-5-webgl%E4%B9%8B%E5%A4%8D%E5%90%88%E5%8F%98%E6%8D%A2%EF%BC%88%E4%BA%8C%EF%BC%89.md)

### 18 Three.js（24 篇）

- [threejs简介](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/1-threejs%E7%AE%80%E4%BB%8B.md)
- [threejs第一个程序](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/2-threejs%E7%AC%AC%E4%B8%80%E4%B8%AA%E7%A8%8B%E5%BA%8F.md)
- [threejs透视相机和正交相机](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/3-threejs%E9%80%8F%E8%A7%86%E7%9B%B8%E6%9C%BA%E5%92%8C%E6%AD%A3%E4%BA%A4%E7%9B%B8%E6%9C%BA.md)
- [threejs渲染器](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/4-threejs%E6%B8%B2%E6%9F%93%E5%99%A8.md)
- [threejs渲染器补充](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/4-threejs%E6%B8%B2%E6%9F%93%E5%99%A8%E8%A1%A5%E5%85%85.md)
- [1-three.js-几何体之Geometry](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/5-1-three.js-%E5%87%A0%E4%BD%95%E4%BD%93%E4%B9%8BGeometry.md)
- [2-three.js-几何体（二）](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/5-2-three.js-%E5%87%A0%E4%BD%95%E4%BD%93%EF%BC%88%E4%BA%8C%EF%BC%89.md)
- [1-threejs之材质基类](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/6-1-threejs%E4%B9%8B%E6%9D%90%E8%B4%A8%E5%9F%BA%E7%B1%BB.md)
- [2-threejs之材质属性使用](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/6-2-threejs%E4%B9%8B%E6%9D%90%E8%B4%A8%E5%B1%9E%E6%80%A7%E4%BD%BF%E7%94%A8.md)
- [3-threejs之裁剪demo](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/6-3-threejs%E4%B9%8B%E8%A3%81%E5%89%AAdemo.md)
- [4-threejs之材质基类（二）](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/6-4-threejs%E4%B9%8B%E6%9D%90%E8%B4%A8%E5%9F%BA%E7%B1%BB%EF%BC%88%E4%BA%8C%EF%BC%89.md)
- [5-threejs之材质](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/6-5-threejs%E4%B9%8B%E6%9D%90%E8%B4%A8.md)
- [1threejs光源之环境光](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/7-1threejs%E5%85%89%E6%BA%90%E4%B9%8B%E7%8E%AF%E5%A2%83%E5%85%89.md)
- [2-threejs光源之平行光](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/7-2-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E5%B9%B3%E8%A1%8C%E5%85%89.md)
- [3-threejs光源之半球光](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/7-3-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E5%8D%8A%E7%90%83%E5%85%89.md)
- [4-threejs光源之点光源](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/7-4-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E7%82%B9%E5%85%89%E6%BA%90.md)
- [5-threejs光源之平面光光源](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/7-5-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E5%B9%B3%E9%9D%A2%E5%85%89%E5%85%89%E6%BA%90.md)
- [6-threejs光源之聚光灯](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/7-6-threejs%E5%85%89%E6%BA%90%E4%B9%8B%E8%81%9A%E5%85%89%E7%81%AF.md)
- [7-threejs点光源补充-阴影](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/7-7-threejs%E7%82%B9%E5%85%89%E6%BA%90%E8%A1%A5%E5%85%85-%E9%98%B4%E5%BD%B1.md)
- [1-threejs之纹理（一）](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/8-1-threejs%E4%B9%8B%E7%BA%B9%E7%90%86%EF%BC%88%E4%B8%80%EF%BC%89.md)
- [2-threejs之纹理（二）](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/8-2-threejs%E4%B9%8B%E7%BA%B9%E7%90%86%EF%BC%88%E4%BA%8C%EF%BC%89.md)
- [3-threejs之纹理参数](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/8-3-threejs%E4%B9%8B%E7%BA%B9%E7%90%86%E5%8F%82%E6%95%B0.md)
- [4-threejs之纹理旋转和偏移](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/8-4-threejs%E4%B9%8B%E7%BA%B9%E7%90%86%E6%97%8B%E8%BD%AC%E5%92%8C%E5%81%8F%E7%A7%BB.md)
- [5-threejs之纹理demo](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/18%20Three.js/8-5-threejs%E4%B9%8B%E7%BA%B9%E7%90%86demo.md)
