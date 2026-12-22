---
disableNunjucks: true
title: "Vue 长列表虚拟滚动与渲染池实现"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# Vue 长列表虚拟滚动与渲染池实现
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 36 分钟

这篇解决的是上万条数据一次性渲染导致页面卡顿和内存升高的问题。思路是只渲染视口附近的数据，用空白容器撑出正确滚动条，再用渲染池复用可见项。读完你会能自己实现一个定高的 RecycleScroll，也知道实际项目该选哪个插件。

## 你将学到

- 长列表卡顿来自哪些渲染和内存开销
- 虚拟滚动为什么要求每一项高度固定
- 空白容器如何撑出正确高度的滚动条
- 渲染池 pool 为什么要同时保存数据和偏移量
- 起止下标为什么一个向下取整，一个向上取整
- translateY 如何把池内元素放到正确位置
- RecycleScroller 与 DynamicScroller 该怎么选

## 一、长列表为什么卡

移动端上拉加载更多，刷久了列表会积累上万条数据。浏览器要创建大量 DOM 节点，Vue 也要维护大量组件实例。新增或删除一项时，还会触发重排和重绘。

```html
<div v-for="item in items" :key="item.id">
  <ListItem :data="item" />
</div>
```

如果每个列表项里还有嵌套组件、表单或点击事件，开销会继续放大。课堂里用一万条数据实测，脚本执行超过一秒，渲染接近一秒，内存也从 56M 涨到 111M。问题不是数据本身，而是把看不见的数据也全部渲染了出来。

## 二、虚拟滚动的总体结构

虚拟滚动的核心一句话：只渲染用户看得见的部分，看不见的不渲染；滚动时重新计算应该显示哪一段数据。

```text
外层容器（固定高度 + overflow: auto）
  └─ 空白容器（height = itemSize × items.length，position: relative）
      └─ 可见项（position: absolute，用 translateY 定位）
```

外层容器负责产生滚动条，高度通常由使用者决定。空白容器本身没有内容，只负责把外层撑到足够高。真正显示的数据项绝对定位在空白容器里，用 transform 调整位置。

## 三、用空白容器撑出滚动条

总高度等于每条数据的高度乘以数据总量。用计算属性实现，items 或 itemSize 变化时会自动更新。此时页面上几乎没有列表元素，渲染压力很低。

```js
export default {
  props: {
    items: {
      type: Array,
      default: () => []
    },
    itemSize: {
      type: Number,
      required: true
    }
  },
  computed: {
    totalSize() {
      return this.items.length * this.itemSize;
    }
  }
};
```

模板里把这个高度写到空白容器上。滚动条看起来和真实长列表一样，但容器内还没有渲染任何列表项。

```html
<div ref="container" class="recycle-scroll-border" @scroll="setPool">
  <div
    class="recycle-scroll-wrap"
    :style="{ height: totalSize + 'px' }"
  ></div>
</div>
```

## 四、渲染池与作用域插槽

渲染池 pool 保存当前需要渲染的数据。每项是一个对象，item 存原始数据，position 存它相对空白容器顶部的偏移量。组件循环 pool，而不是循环全部 items。

```html
<div ref="container" class="recycle-scroll-border" @scroll="setPool">
  <div class="recycle-scroll-wrap" :style="{ height: totalSize + 'px' }">
    <div
      class="recycle-scroll-item"
      v-for="poolItem in pool"
      :key="poolItem.item[keyField]"
      :style="{ transform: 'translateY(' + poolItem.position + 'px)' }"
    >
      <slot :item="poolItem.item"></slot>
    </div>
  </div>
</div>
```

组件并不知道每项要显示什么，可能是评论，也可能是微博，所以用作用域插槽把原始数据交出去。keyField 让使用者指定哪个属性是稳定编号，默认是 id。

```css
.recycle-scroll-border {
  overflow: auto;
}

.recycle-scroll-wrap {
  position: relative;
}

.recycle-scroll-item {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
}
```

## 五、setPool 如何算出起止下标

startIndex 表示前面隐藏了多少项，用 scrollTop 除以 itemSize。算出来是 2.5 时，说明第三项只隐藏了一半，仍然看得见，所以只能算两项隐藏，这里用 Math.floor 向下取整。

endIndex 表示滚动到底部位置对应第几项，用 scrollTop 加容器可见高度，再除以 itemSize。算出来是 10.5 时，最后一项显示了一半，不能丢，所以要用 Math.ceil 向上取整。

```js
const scrollTop = this.$refs.container.scrollTop;
const height = this.$refs.container.clientHeight;

let startIndex = Math.floor(scrollTop / this.itemSize);
let endIndex = Math.ceil((scrollTop + height) / this.itemSize);
```

取到范围后，用 slice 截取数据，并把每项映射成带 position 的池内对象。slice 的结束下标取不到，正好和 Math.ceil 的结果配合。

## 六、偏移量与白板缓冲

position 只需要算出池内第一项的位置，后面的项依次加一个 itemSize。第一项的位置等于 startIndex 乘以 itemSize。如果滑动太快，JS 计算跟不上，视口可能短暂空白，所以上下各多渲染十项作为缓冲。

```js
export default {
  props: {
    items: {
      type: Array,
      default: () => []
    },
    itemSize: {
      type: Number,
      required: true
    },
    keyField: {
      type: String,
      default: "id"
    }
  },
  data() {
    return {
      pool: [],
      prevBuffer: 10,
      nextBuffer: 10
    };
  },
  computed: {
    totalSize() {
      return this.items.length * this.itemSize;
    }
  },
  mounted() {
    this.setPool();
  },
  methods: {
    setPool() {
      const scrollTop = this.$refs.container.scrollTop;
      const height = this.$refs.container.clientHeight;
      let startIndex = Math.floor(scrollTop / this.itemSize);
      let endIndex = Math.ceil((scrollTop + height) / this.itemSize);

      startIndex = Math.max(0, startIndex - this.prevBuffer);
      endIndex = endIndex + this.nextBuffer;

      const startPosition = startIndex * this.itemSize;
      this.pool = this.items.slice(startIndex, endIndex).map((item, i) => ({
        item: item,
        position: startPosition + i * this.itemSize
      }));
    }
  }
};
```

mounted 时先调用一次 setPool，之后每次 scroll 再调用。滚动过程中真正变化的只是少量池内元素的数据和 translateY，视觉上就像不断出现新项。

## 七、实际项目用现成插件

工作中没必要从零写这套逻辑，可以直接安装 vue-virtual-scroller。它内部做的就是生成高容器、绝对定位可见项、滚动时更新 translateY，并预留上下缓冲空间。

```text
npm i vue-virtual-scroller
```

定高列表优先用 RecycleScroller，性能最好。每项高度不固定时用 DynamicScroller，但它会带来额外性能损耗。局部注册组件并导入 CSS 即可使用。

```vue
<template>
  <RecycleScroller
    class="list-scroller"
    :items="list"
    :item-size="54"
    key-field="id"
    v-slot="{ item }"
  >
    <ListItem :data="item" />
  </RecycleScroller>
</template>

<script>
import { RecycleScroller } from "vue-virtual-scroller";
import "vue-virtual-scroller/dist/vue-virtual-scroller.css";

export default {
  components: { RecycleScroller },
  data() {
    return { list: [] };
  }
};
</script>
```

## 常见坑

- 每项高度不固定却强行使用定高方案，位置会越来越偏。
- startIndex 用 Math.ceil，endIndex 用 Math.floor，导致边缘项缺失或重复。
- 忘记给外层容器设置固定高度，滚动条不会出现。
- 没有预留上下缓冲，快速滚动时容易看到白板。
- keyField 指向会变化的值，Vue 复用节点时容易渲染错数据。
- 直接循环 items 而不是 pool，虚拟滚动就失去了意义。

## 面试官会问什么

**Q1：什么是虚拟滚动？**  
A：只渲染视口附近的数据，用空白容器模拟完整列表的高度。滚动时重新计算可见范围，复用有限数量的元素来显示不同数据。

**Q2：为什么要求每项高度固定？**  
A：因为 startIndex、endIndex 和 position 都依赖 itemSize 做乘除。高度不固定时，无法快速知道前面累计了多少高度，也无法直接算出偏移量。

**Q3：为什么 startIndex 向下取整，endIndex 向上取整？**  
A：startIndex 算到 2.5 说明第三项只隐藏一半，还看得见，只能算两项隐藏。endIndex 算到 10.5 说明最后一项显示一半，不能丢，所以要向上取整把它包含进来。

**Q4：渲染池里的 position 怎么算？**  
A：第一项的 position 是 startIndex 乘以 itemSize，后续每项依次加一个 itemSize。模板用 translateY 把这个偏移应用到绝对定位元素上。

**Q5：实际项目一定要自己实现吗？**  
A：不一定。定高列表推荐直接用 vue-virtual-scroller 的 RecycleScroller。高度不确定的列表可以用 DynamicScroller，但性能损耗更大。

## 总结

长列表优化的关键不是少加载数据，而是少渲染数据。空白容器负责撑出滚动条，渲染池负责保存可见范围，起止下标和 translateY 负责把数据放到正确位置。理解这条链路后，无论自己写组件还是用现成插件，都能判断它为什么有效、什么时候会失效。

⬅️ 上一篇：[keep-alive](/2026/12/05/duiyi/1786-interview-m08-012/) ｜ 下一篇：[其他API](/2026/12/05/duiyi/1788-interview-m08-014/) ➡️ ｜ 返回模块 ｜ 所属合集
