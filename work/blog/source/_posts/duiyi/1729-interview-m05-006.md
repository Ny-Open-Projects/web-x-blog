---
disableNunjucks: true
title: "IndexedDB：对象仓库、索引、事务与游标分页实战"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# IndexedDB：对象仓库、索引、事务与游标分页实战

> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 42 分钟

localStorage 只能存少量键值对，既建不了索引也没法搜索，数据量一大就撑不住。IndexedDB 是浏览器提供的本地数据库，支持对象仓库、索引、事务和游标，能存海量结构化数据。本文从它和常见存储方案的对比讲起，把打开、建表、增删改查、索引范围查询、游标分页和跨标签页同步这些操作全部走一遍。

## 你将学到

- IndexedDB 与 Cookie、localStorage、sessionStorage 在容量和检索能力上的差别。
- 数据库、对象仓库、索引、事务、游标、请求这六个核心概念之间的关系。
- `indexedDB.open` 的三个事件与 `onupgradeneeded` 里建表建索引的正确时机。
- 事务三步走的新增写法，以及 `add` 与 `put` 的区别。
- 按主键查询的 `get`、`getAll` 与 `request.result`。
- 游标 `openCursor`、`continue`、`advance` 的遍历和分页原理。
- 索引查询配合 `IDBKeyRange` 的四种范围写法。
- 游标批量删除与批量更新，以及跨标签页数据同步的实现方式。

## 一、为什么需要 IndexedDB：存储方案对比

在浏览器里存数据，常见方案有好几种，各自的能力差别不小，先看一张对比表：

| 方案 | 容量 | 主要短板 |
|---|---|---|
| Cookie | 大约 4KB | 容量太小，每次请求还会自动带给服务器 |
| localStorage / sessionStorage | 一般几 MB | 只存键值对，同步 API 会阻塞，不提供搜索，更没有索引 |
| IndexedDB | 数百 MB 甚至更多，按源分配配额 | API 偏底层，写法相对复杂 |

为什么需要 IndexedDB？大背景是这样：以前的应用是重服务器轻客户端，数据都放在服务器；现在浏览器的能力越来越强，很多数据可以放到客户端，减少服务器请求，本地读取速度也更快。当需要在客户端存大量结构化数据时，localStorage 明显不够用，第一个应该想到的就是 IndexedDB。

几个典型场景可以帮我们建立直觉。数据可视化应用要展示的大数据集，可能有几万条记录；地图应用需要把一批地图信息存在本地离线用；即时聊天工具要把聊天记录存在本地，换了一台设备记录就没了，因为数据存在原来那台设备的浏览器里。这些场景的共同点就是数据量大、需要按条件检索、偶尔还要更新，正好落在 IndexedDB 的能力范围内。

## 二、核心概念地图：数据库、对象仓库、索引、事务、游标、请求

IndexedDB 的概念比 localStorage 多一点，但都能用熟悉的东西类比。逐个看清楚。

**数据库（IDBDatabase）**是数据的容器。每个域名下可以新建任意多个数据库，数据库之间互相独立。用 `indexedDB.open` 打开，回调里拿到的实例就是它。

**对象仓库（objectStore）**可以类比关系型数据库里的表，也可以想成一张 Excel 表格。一个数据库里包含若干个对象仓库，数据以键值对和对象的形式存在里面。

**索引（IDBIndex）**像新华字典的拼音索引或者部首索引。仓库里的数据以主键来定位，如果还想按别的字段快速查询，就要给那个字段建索引。有了索引，按该字段检索的速度会大大提升。一个仓库上可以建多个不同字段的索引。

**事务（IDBTransaction）**和前面数据库部分讲的事务是一个概念：一连串操作要么全部成功，要么全部失败并回滚。所有读写操作都必须通过事务进行，事务开启时就要声明要操作哪些仓库、是只读还是读写。

**游标（IDBCursor）**是指向记录的指针。它一行一行往下走，每走一行返回一条数据，走到头返回空值。按非主键条件查询、需要遍历多条记录时用的就是它。

**操作请求（IDBRequest）**是每次异步操作返回的对象。在它身上监听 `onsuccess`、`onerror` 等事件，结果通过请求对象的 `result` 属性获取。

把六个概念串成一句话：打开数据库，在版本升级事件里创建对象仓库和索引，通过事务打开仓库，发起一个请求，请求的 `onsuccess` 里拿结果，需要多条记录时用游标逐条读取。

## 三、特点盘点：键值对、异步、事务、同源、大容量

除了上面这些概念，IndexedDB 还有几个特性需要记住，面试时经常拿来和 localStorage 做对比。

第一，键值对存储。它属于 NoSQL 风格，数据以键值对和 JavaScript 对象的形式存储，键可以是有序的字段，值可以是对象、数组、二进制数据等。

第二，异步。所有操作都通过事件回调返回结果，不会锁死浏览器主线程。对比 localStorage 的同步读写，后者在大数据量时可能卡住页面，IndexedDB 就没有这个问题。

第三，支持事务。一组读写操作可以装进同一个事务，失败时整体回滚。

第四，同源限制。数据库归属于创建它的源，不同源之间不能互相访问。

第五，空间大。容量按源分配，能存几百兆甚至更多，远超 localStorage 的几兆上限，适合存大量结构化数据。

第六，支持二进制存储。图片、文件片段等二进制数据可以直接存成 Blob 或 ArrayBuffer。

## 四、打开数据库：indexedDB.open 与三个事件

所有操作的起点是 `indexedDB.open`。它挂在全局的 `indexedDB` 对象上，接收数据库名称和可选版本号，返回一个请求对象：

```js
const request = indexedDB.open('stuDB', 1);

request.onsuccess = function (event) {
  const db = event.target.result;
  console.log('数据库打开成功', db);
};

request.onerror = function (event) {
  console.log('数据库打开失败', event);
};

request.onupgradeneeded = function (event) {
  const db = event.target.result;
  console.log('数据库升级或首次创建', db);
};
```

三个事件各自负责什么要分清。`onsuccess` 在数据库成功打开后触发，回调里通过 `event.target.result` 拿到数据库实例。`onerror` 在打开失败时触发。`onupgradeneeded` 比较特殊，它在数据库首次创建或者版本号升级时触发，是整个数据库唯一的建表建索引时机。

如果传入的数据库名称不存在，浏览器会自动创建数据库并触发 `onupgradeneeded`。如果数据库已经存在且版本号一致，只触发 `onsuccess`，不会走升级事件。把版本号从 1 改成 2 再打开，又会触发一次 `onupgradeneeded`，此时可以在里面修改仓库结构。

`event.target` 指的是发起这次打开操作的请求对象，请求对象的 `result` 就是数据库实例。也可以直接用局部变量保存数据库实例，方便在回调外使用：

```js
let dbInstance = null;

function openDatabase(name, version) {
  return new Promise(function (resolve, reject) {
    const request = indexedDB.open(name, version || 1);

    request.onsuccess = function (event) {
      dbInstance = event.target.result;
      resolve(dbInstance);
    };

    request.onerror = function () {
      reject(new Error('数据库打开失败'));
    };
  });
}
```

用 Promise 包一层之后，调用端可以用 `then` 或者 `await` 拿到数据库实例，避免在回调里写后续逻辑。

## 五、首次升级：onupgradeneeded 里建仓库与索引

建表建索引必须放在 `onupgradeneeded` 里。如果放进 `onsuccess`，会直接报错，因为这时数据库版本已经确定，不能再改结构。

仓库的创建用 `db.createObjectStore`，第一个参数是仓库名，第二个参数是配置对象：

```js
request.onupgradeneeded = function (event) {
  const db = event.target.result;

  const store = db.createObjectStore('stu', {
    keyPath: 'stuId',
    autoIncrement: true
  });

  store.createIndex('stuIdIndex', 'stuId', { unique: true });
  store.createIndex('stuNameIndex', 'stuName', { unique: false });
  store.createIndex('stuAgeIndex', 'stuAge', { unique: false });
};
```

`keyPath` 指定主键字段，这里的 `stuId` 就是每条学生记录的学号，主键的值从对象里的 `stuId` 属性读取。`autoIncrement: true` 表示主键自动递增，插入记录时不提供主键值，仓库会自动分配。一个对象仓库只能有一个主键。

索引用仓库对象的 `createIndex` 创建，接收三个参数：索引名、对应字段名、配置对象。配置对象里 `unique` 表示该索引值是否唯一。这里给学号建了唯一索引，姓名和年龄建的是非唯一索引，理由是姓名可能重名，年龄更容易重复，只有学号能保证不重复。

建好的索引会在之后的查询里派上用场。从开发者工具的 Application 面板进入 IndexedDB，展开数据库能看到对象仓库和下面挂的索引，结构和代码里写的一致。

如果升级时要新增仓库或者索引，需要先判断是否已经存在，避免重复创建报错：

```js
request.onupgradeneeded = function (event) {
  const db = event.target.result;

  if (!db.objectStoreNames.contains('stu')) {
    const store = db.createObjectStore('stu', { keyPath: 'stuId' });
    store.createIndex('stuNameIndex', 'stuName', { unique: false });
  }

  if (!db.objectStoreNames.contains('course')) {
    const store = db.createObjectStore('course', { keyPath: 'courseId' });
    store.createIndex('courseNameIndex', 'courseName', { unique: false });
  }
};
```

`db.objectStoreNames.contains` 用来判断仓库是否已经存在。版本升级会重新执行整个升级回调，加上判断之后，已经建过的仓库不会重复创建，只把新增的部分补上。

## 六、关闭与删除数据库

数据库用完可以关闭，避免占用连接。调用实例上的 `close` 方法即可：

```js
function closeDatabase(db) {
  if (db) {
    db.close();
    console.log('数据库已关闭');
  }
}
```

删除整个数据库用 `indexedDB.deleteDatabase`，传数据库名称，它返回一个请求对象，同样通过事件监听结果：

```js
function deleteDatabase(name) {
  const request = indexedDB.deleteDatabase(name);

  request.onsuccess = function () {
    console.log('数据库删除成功');
  };

  request.onerror = function () {
    console.log('数据库删除失败');
  };

  request.onblocked = function () {
    console.log('数据库删除被阻塞，还有其他页面连接着它');
  };
}
```

删除时如果有别的页面还开着同一个数据库，会先触发 `onblocked`，等那些连接都关闭之后才真正删除。这种设计是为了避免一个页面在读写时数据库突然消失。开发时如果发现删不掉，检查是不是有多个标签页打开了同一个应用。

## 七、新增数据：事务三步走

写数据的第一步是开启事务，第二步打开对象仓库，第三步发起操作请求。这套流程在所有增删改查里都一样。

```js
function addData(db, storeName, data) {
  const request = db
    .transaction([storeName], 'readwrite')
    .objectStore(storeName)
    .add(data);

  request.onsuccess = function () {
    console.log('数据写入成功');
  };

  request.onerror = function () {
    console.log('数据写入失败');
  };
}

addData(dbInstance, 'stu', { stuId: 1, stuName: '张三', stuAge: 18 });
```

逐段拆开看。`db.transaction([storeName], 'readwrite')` 开启事务，第一个参数是仓库名数组，可以一次声明多个仓库，第二个参数是模式，`readwrite` 表示读写。如果只需要读，用 `readonly` 模式，只读模式在多个事务之间可以并发执行，性能更好。

`.objectStore(storeName)` 从事务里拿到指定的对象仓库。`.add(data)` 发起新增请求，返回一个 `IDBRequest`。在请求的 `onsuccess` 和 `onerror` 上监听结果。

这里有个容易忽略的细节：把这几步写成链式调用时，逗号号和属性名都要写对，`transaction` 拼错会提示 `is not a function`，对象仓库名写错则会抛 NotFoundError。调试时先确认仓库名和数据库里实际的一致。

## 八、add 与 put 的区别

对象仓库上有两个写入方法，`add` 和 `put`，区别在主键冲突时的行为。

`add` 要求主键不存在，如果主键已经存在，请求会失败并触发 `onerror`。带 `autoIncrement` 的主键在插入时不传主键值，仓库会自动分配一个新值，所以用 add 比较合适。

`put` 则按主键判断：主键不存在时直接新增，主键已存在时覆盖原来的记录，相当于新增和更新的合并。有时代码里直接用 put 来做新增，因为不需要关心这条记录是不是已经存在。

```js
function saveData(db, storeName, data) {
  const request = db
    .transaction([storeName], 'readwrite')
    .objectStore(storeName)
    .put(data);

  request.onsuccess = function () {
    console.log('保存成功，主键为', request.result);
  };

  request.onerror = function () {
    console.log('保存失败');
  };
}

saveData(dbInstance, 'stu', { stuId: 1, stuName: '张三', stuAge: 18 });
saveData(dbInstance, 'stu', { stuId: 1, stuName: '张三丰', stuAge: 20 });
```

上面两次调用，第一次主键 1 不存在，新增成功；第二次主键 1 已存在，put 直接覆盖，最终记录里剩下的是「张三丰」。更新数据时用 put 要注意一点：它按主键定位，主键字段本身不要改，改了就会变成另一条记录。

## 九、按主键查询：get、getAll 与 request.result

查询有两种按主键取数据的方式。`get(key)` 按主键查一条，结果在请求对象的 `result` 里；`getAll()` 不传参，返回仓库里所有记录组成的数组。

```js
function getDataByKey(db, storeName, key) {
  return new Promise(function (resolve, reject) {
    const request = db
      .transaction([storeName], 'readonly')
      .objectStore(storeName)
      .get(key);

    request.onsuccess = function () {
      resolve(request.result);
    };

    request.onerror = function () {
      reject(new Error('按主键查询失败'));
    };
  });
}

function getAllData(db, storeName) {
  return new Promise(function (resolve, reject) {
    const request = db
      .transaction([storeName], 'readonly')
      .objectStore(storeName)
      .getAll();

    request.onsuccess = function () {
      resolve(request.result);
    };

    request.onerror = function () {
      reject(new Error('查询全部失败'));
    };
  });
}
```

注意查询结果的读取位置和 WebSQL 完全不同。IndexedDB 里结果直接在 `request.result` 上，`get` 返回匹配的那一条对象，找不到时返回 `undefined`；`getAll` 返回数组，没有数据时返回空数组。

把事务模式写成 `readonly` 是查询场景的一个优化点。只读事务之间可以并行，而读写事务需要排队等待其他读写事务结束。写代码时如果只是查数据，尽量用 `readonly`。

## 十、游标遍历：openCursor 与多次 onsuccess

`getAll` 一次性把所有记录取回来，数据量大时比较占内存；想一条一条处理，就用游标。在对象仓库上调用 `openCursor()`，请求对象的 `onsuccess` 会触发多次，每次触发时 `event.target.result` 是当前游标的位置。

```js
function cursorGetAll(db, storeName) {
  return new Promise(function (resolve) {
    const list = [];
    const request = db
      .transaction([storeName], 'readonly')
      .objectStore(storeName)
      .openCursor();

    request.onsuccess = function (event) {
      const cursor = event.target.result;
      if (cursor) {
        list.push(cursor.value);
        cursor.continue();
      } else {
        resolve(list);
      }
    };
  });
}
```

这段代码有几个关键点。游标打开时指向第一条记录，第一次 `onsuccess` 里 `cursor` 是一个对象，`cursor.value` 就是当前这条完整数据，`cursor.key` 是当前主键。调用 `cursor.continue()` 让游标移动到下一条，移动完成后会再次触发 `onsuccess`。当游标走到末尾时，`event.target.result` 变成 `null`，这时表示遍历结束，把收集到的数组 resolve 出去。

最容易搞错的是 `onsuccess` 会触发多次。初学者常以为它和 `get` 一样只触发一次，结果只拿到第一条数据。记住游标请求是一个「每次前进都触发一次成功事件」的特殊请求。

游标也可以反向遍历，给 `openCursor` 传一个范围和一个方向参数 `prev` 即可从后往前读。按主键排序是默认顺序，仓库里的记录始终保持按键有序。

## 十一、更新数据：put 按主键覆盖

更新单条记录最简单的办法就是 `put`。先根据主键把原记录查出来，修改需要改的字段，再 put 回去：

```js
function updateStudent(db, stuId, changes) {
  return getDataByKey(db, 'stu', stuId).then(function (record) {
    if (!record) {
      throw new Error('记录不存在');
    }

    const updated = Object.assign({}, record, changes, { stuId: stuId });

    return new Promise(function (resolve, reject) {
      const request = db
        .transaction(['stu'], 'readwrite')
        .objectStore('stu')
        .put(updated);

      request.onsuccess = function () {
        resolve(request.result);
      };

      request.onerror = function () {
        reject(new Error('更新失败'));
      };
    });
  });
}
```

这里先读再写分成两个事务，因为读取是异步的，不能在同一个事务里等待读取的回调再发起写入：IndexedDB 的事务会在没有待处理请求时自动提交，回调里再发新请求已经来不及。如果更新逻辑不依赖旧值，比如整条覆盖，直接 put 一个包含完整字段的新对象就行，一个事务就够。

想批量更新满足条件的一批记录，就要用游标配合 `cursor.update(newValue)`。游标指向某条记录时，调用 `cursor.update` 会更新当前记录，然后继续 `cursor.continue()`：

```js
function updateAllAges(db, storeName, targetAge, newAge) {
  return new Promise(function (resolve) {
    const store = db
      .transaction([storeName], 'readwrite')
      .objectStore(storeName);
    const index = store.index('stuAgeIndex');
    const request = index.openCursor(IDBKeyRange.only(targetAge));

    request.onsuccess = function (event) {
      const cursor = event.target.result;
      if (cursor) {
        const data = Object.assign({}, cursor.value, { stuAge: newAge });
        cursor.update(data);
        cursor.continue();
      } else {
        resolve('批量更新完成');
      }
    };
  });
}
```

`cursor.value` 拷一份出来改字段再传回 `cursor.update`，不能直接修改原对象，否则可能影响游标内部维护的状态。`cursor.update` 内部也是对主键发起更新，主键不能变。

## 十二、删除数据：delete 与游标批量删

按主键删除一条记录，用对象仓库的 `delete(key)`：

```js
function deleteByKey(db, storeName, key) {
  return new Promise(function (resolve, reject) {
    const request = db
      .transaction([storeName], 'readwrite')
      .objectStore(storeName)
      .delete(key);

    request.onsuccess = function () {
      resolve('删除成功');
    };

    request.onerror = function () {
      reject(new Error('删除失败'));
    };
  });
}
```

拿不到主键、只知道某个条件的时候，就要用索引加游标，把满足条件的记录逐条删掉。当前游标指向某条记录时，调用 `cursor.delete()` 删除它，然后 `cursor.continue()` 走到下一条：

```js
function deleteByIndexValue(db, storeName, indexName, indexValue) {
  return new Promise(function (resolve) {
    const request = db
      .transaction([storeName], 'readwrite')
      .objectStore(storeName)
      .index(indexName)
      .openCursor(IDBKeyRange.only(indexValue));

    request.onsuccess = function (event) {
      const cursor = event.target.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      } else {
        resolve('删除完成');
      }
    };
  });
}

deleteByIndexValue(dbInstance, 'stu', 'stuNameIndex', '张三');
```

这段代码会把姓名索引值等于「张三」的记录全部删掉。删除过程中每删一条就继续走，直到游标返回空值再 resolve。索引上的游标遍历的是索引记录，`cursor.value` 仍然是仓库里的完整对象，`cursor.delete` 删除的也是仓库里的那条记录。

## 十三、索引查询：IDBKeyRange 的四种范围

只按主键查远远不够，更多时候业务条件落在别的字段上，这就轮到索引出场。在仓库上调用 `index(索引名)` 取得索引对象，索引对象上有 `get`、`getAll`、`openCursor`、`count` 等方法，用法和仓库类似。

按索引查等值记录，可以只传索引值：

```js
function getByIndex(db, storeName, indexName, indexValue) {
  return new Promise(function (resolve, reject) {
    const request = db
      .transaction([storeName], 'readonly')
      .objectStore(storeName)
      .index(indexName)
      .get(indexValue);

    request.onsuccess = function () {
      resolve(request.result);
    };

    request.onerror = function () {
      reject(new Error('索引查询失败'));
    };
  });
}
```

索引的 `get` 返回满足条件的第一条记录，如果没有匹配返回 `undefined`。想拿到全部满足条件的记录，用 `getAll`；想逐条处理，用 `openCursor` 配范围对象。

范围查询靠 `IDBKeyRange`，它表示一组主键范围，常用方法有四个：

| 方法 | 含义 |
|---|---|
| `IDBKeyRange.only(v)` | 只匹配等于 v 的值 |
| `IDBKeyRange.lowerBound(v, open)` | 匹配大于等于 v 的值，第二个参数传 true 时变为大于 v |
| `IDBKeyRange.upperBound(v, open)` | 匹配小于等于 v 的值，第二个参数传 true 时变为小于 v |
| `IDBKeyRange.bound(l, u, lOpen, uOpen)` | 同时指定下限和上限，后两个参数控制是否排除边界 |

例如要查年龄不小于 20 的学生：

```js
function queryByAgeRange(db, minAge) {
  return new Promise(function (resolve) {
    const request = db
      .transaction(['stu'], 'readonly')
      .objectStore('stu')
      .index('stuAgeIndex')
      .getAll(IDBKeyRange.lowerBound(minAge));

    request.onsuccess = function () {
      resolve(request.result);
    };
  });
}
```

把范围对象传给 `getAll` 就能一次性拿到结果数组。范围对象也可以用在 `openCursor` 上，配合游标逐条处理。`bound(18, 25)` 查闭区间，`bound(18, 25, true, true)` 查开区间，边界是否包含由后两个布尔值决定。

## 十四、索引加游标：查出所有满足条件的数据

索引和游标组合是 IndexedDB 最常用的查询模式。`index(索引名).openCursor(范围)` 会在索引上遍历满足范围的记录，每条记录的 `cursor.value` 是仓库里的完整对象：

```js
function getDataByIndexAndCursor(db, storeName, indexName, range) {
  return new Promise(function (resolve) {
    const list = [];
    const request = db
      .transaction([storeName], 'readonly')
      .objectStore(storeName)
      .index(indexName)
      .openCursor(range);

    request.onsuccess = function (event) {
      const cursor = event.target.result;
      if (cursor) {
        list.push(cursor.value);
        cursor.continue();
      } else {
        resolve(list);
      }
    };
  });
}
```

上面的工具函数接收仓库名、索引名和范围对象，返回满足范围的记录数组。实际调用可以再包一层业务函数，把数据库实例和业务参数固定下来：

```js
function queryAllByAge() {
  return getDataByIndexAndCursor(
    dbInstance,
    'stu',
    'stuAgeIndex',
    IDBKeyRange.lowerBound(20)
  ).then(function (list) {
    console.log('年龄不小于20的学生共有', list.length, '条');
    return list;
  });
}
```

这套模式和前面游标遍历的结构完全一样，区别只是游标的来源换成了索引，并且传入了范围。用 `IDBKeyRange.only(indexValue)` 可以查出所有索引值等于某个值的记录，用 `lowerBound` 可以查出所有大于等于某个年龄的记录，用 `bound` 可以圈定一个区间。

## 十五、分页查询：advance 跳过与计数器

IndexedDB 没有 SQL 里的 `limit` 和 `offset` 现成语法，分页要自己实现。思路是游标加两个工具：`cursor.advance(n)` 往前跳过 n 条，计数器统计当前页装了多少条。

```js
function getPageByCursor(db, storeName, page, pageSize) {
  return new Promise(function (resolve) {
    const list = [];
    let counter = 0;
    let isPass = true;

    const request = db
      .transaction([storeName], 'readonly')
      .objectStore(storeName)
      .openCursor();

    request.onsuccess = function (event) {
      const cursor = event.target.result;

      if (page > 1 && isPass) {
        isPass = false;
        cursor.advance((page - 1) * pageSize);
        return;
      }

      if (cursor) {
        list.push(cursor.value);
        counter++;
        if (counter < pageSize) {
          cursor.continue();
        } else {
          resolve(list);
        }
      } else {
        resolve(list);
      }
    };
  });
}
```

逐段解释。第一页不需要跳过任何数据，`page > 1` 为假，直接走收集逻辑。从第二页开始，第一次进入 `onsuccess` 时先执行 `cursor.advance((page - 1) * pageSize)`，第一页有 5 条时，第二页要跳过 5 条，第三页要跳过 10 条。`advance` 也会异步移动游标并再次触发 `onsuccess`，所以用 `isPass` 标记保证只跳一次，跳完这次回调直接 return。

跳过之后进入正常的收集流程：把 `cursor.value` 放进数组，计数器加一。计数器没到 `pageSize` 就调用 `cursor.continue()` 继续来下一条；计数器到了就 resolve 当前页的结果，可以顺手把游标置空让请求结束。如果数据提前走完，游标返回空值，同样 resolve 已经收集到的部分，不会卡住。

计算一下位置就能验证：每页 5 条，第一页取第 1 到 5 条，第二页跳过 5 条取第 6 到 10 条，第三页跳过 10 条取第 11 到 15 条。实际数据只有 18 条时，第四页取到第 16 到 18 条就结束，结果数组长度是 3。

分页也可以和索引查询组合使用。只需要把 `objectStore(storeName).openCursor()` 换成 `index(indexName).openCursor(IDBKeyRange.lowerBound(minAge))`，先按年龄筛选，再在筛选后的集合里按页取数据。分页逻辑不用改，过滤条件交给范围对象。

## 十六、记录数量统计与游标方向

除了取数据，索引和仓库上还有 `count` 方法用来统计条数。给 `count` 传范围对象可以统计范围内有多少条：

```js
function countByAge(db, minAge) {
  return new Promise(function (resolve) {
    const request = db
      .transaction(['stu'], 'readonly')
      .objectStore('stu')
      .index('stuAgeIndex')
      .count(IDBKeyRange.lowerBound(minAge));

    request.onsuccess = function () {
      resolve(request.result);
    };
  });
}
```

分页组件经常需要总数来算总页数，用 `count` 加同一个范围对象就能拿到，不必把全部数据读出来再数。

前面提到游标默认按主键从小到大走。给 `openCursor` 的第二个参数传 `'prev'` 可以反向遍历，从大到小读取；传 `'nextunique'` 或 `'prevunique'` 则在遍历索引时跳过重复的索引值。这些方向参数在实现排行榜、按时间倒序列表时很有用。

## 十七、封装库与生态

原生 IndexedDB 的 API 每次都要「开事务、开仓库、发请求、监听事件」，代码比较啰嗦。社区里有很多基于 IndexedDB 的封装库，比如 Dexie.js，把操作包装成链式查询，写法接近 ORM。它和 IndexedDB 的关系有点像 jQuery 和原生 DOM API 的关系：原生 API 是基础，封装库让常用的增删改查更顺手。

初学阶段建议先把原生 API 摸熟，至少把打开、建仓库、建索引、增删改查、游标这六件事亲手写过一遍。因为封装库的很多概念，比如版本升级、索引、事务边界，都是对原生能力的直接映射，理解了原生排查问题时也更有底。等熟悉之后再根据项目需要决定要不要引入封装库。

## 十八、跨标签页数据同步：轮询与事件

同一个源下打开两个标签页，一个页面往 IndexedDB 里写数据，另一个页面想实时看到变化。基础做法是定时轮询：

```js
function watchChanges(db, storeName, onChange) {
  let lastLength = -1;

  setInterval(function () {
    const request = db
      .transaction([storeName], 'readonly')
      .objectStore(storeName)
      .count();

    request.onsuccess = function () {
      if (lastLength === -1) {
        lastLength = request.result;
        return;
      }
      if (request.result !== lastLength) {
        lastLength = request.result;
        onChange();
      }
    };
  }, 1000);
}
```

这段逻辑每秒统计一次条数，条数发生变化就触发回调去重新读数据并渲染。优点是实现简单，缺点是总有最多一秒的延迟，而且每次轮询都要开一个事务，数据量大时效率不高。

实际项目里更好的选择是 `BroadcastChannel` 或者监听 `storage` 事件：写入页面写完数据后发一条消息，其他页面收到消息后再去读。两种方式的缺点也很明显，`storage` 事件只有在 localStorage 被修改时才触发，`BroadcastChannel` 只能传递消息不能跨页面持久化。常见组合是数据仍然存入 IndexedDB，变化的通知走 BroadcastChannel，这样既有持久化又能及时同步。轮询只适合作为兜底或者演示。

## 常见坑

- **在 `onsuccess` 里创建仓库**：创建对象仓库和索引只能在 `onupgradeneeded` 里进行，写错时机直接抛错。需要改结构就提升版本号。
- **以为游标的 `onsuccess` 只触发一次**：游标的成功事件每移动一条就触发一次，结束时会收到 `null`，结束条件要写成 `if (cursor)`。
- **修改主键字段后 put**：put 按主键定位，改主键会被当成另一条记录新增，原记录还在。更新时保持主键不变。
- **在事务回调里等待一个外部 Promise**：IndexedDB 事务在没有待处理请求时会自动提交，`await` 一个普通 Promise 之后事务可能已经关闭，后续请求会报错。
- **用 `add` 插入已存在的主键**：会触发约束错误，需要区分新增和覆盖时，新增用 add、覆盖用 put。
- **忘了 `cursor.continue()` 或 `advance()`**：游标停在原地，回调不再触发，Promise 永远不 resolve。
- **把大量数据用 `getAll` 一次读出**：内存占用大，页面数据多的时候优先用游标加 `advance` 分页。
- **仓库名或索引名写错**：报错信息比较隐晦，先在开发者工具里确认实际的仓库名与索引名。

## 面试官会问什么

**问：IndexedDB 是什么？和 localStorage 有什么区别？**

答：IndexedDB 是浏览器提供的本地数据库，属于 NoSQL 风格的键值对存储，支持对象仓库、索引、事务和游标。和 localStorage 相比，它容量大得多，从几 MB 提升到数百 MB 甚至更多；API 是异步的，不会阻塞主线程；支持索引检索和游标遍历；支持事务和二进制数据。localStorage 只适合存少量简单键值对。

**问：IndexedDB 的核心概念有哪些？**

答：数据库 IDBDatabase 是容器；对象仓库 objectStore 类似表，存对象记录；索引 IDBIndex 用来加速按非主键字段查询；事务 IDBTransaction 把一组操作打包成整体；游标 IDBCursor 用来逐条遍历记录；请求 IDBRequest 是每次异步操作返回的对象，结果在 `request.result`，通过 `onsuccess` 和 `onerror` 事件获取。

**问：什么时候创建对象仓库和索引？为什么不能在 onsuccess 里创建？**

答：必须在 `onupgradeneeded` 事件里创建，它在数据库首次创建或版本号提升时触发，是唯一能修改数据库结构的时机。`onsuccess` 触发时数据库已经处于打开状态，结构已经确定，再调 `createObjectStore` 会抛错。

**问：游标查询有什么特点？怎么实现分页？**

答：游标的 `onsuccess` 会被触发多次，每调用一次 `cursor.continue()` 向前移动一条并再次触发，遍历结束时返回 `null`。分页利用 `cursor.advance((page - 1) * pageSize)` 跳过前面页的数据，再用计数器累加当前页收集的条数，到 `pageSize` 就 resolve。没有原生的 limit 与 offset，需要自己控制。

**问：`add` 和 `put` 有什么区别？**

答：两者都用于写入。`add` 在主键已存在时失败，触发错误事件，适合只新增的场景；`put` 在主键存在时覆盖原记录，不存在时新增，相当于新增与更新的合并。更新单条数据通常用 `put`，但要保证主键不变。

**问：`IDBKeyRange` 有什么用？常用方法有哪些？**

答：它是主键或者索引值的范围对象，配合 `getAll`、`openCursor`、`count` 做范围查询。常用 `only(v)` 精确匹配，`lowerBound(v, open)` 表示大于等于，`upperBound(v, open)` 表示小于等于，`bound(lower, upper, lowerOpen, upperOpen)` 同时限定上下界；第二个或后两个布尔参数控制边界是否排除。

## 总结

整篇的主线可以串成六步：用 `indexedDB.open` 打开数据库，在 `onsuccess` 里拿实例、在 `onupgradeneeded` 里建仓库和索引；操作时先开事务声明仓库和模式，再打开对象仓库；新增用 `add` 或 `put`，按主键查用 `get` 和 `getAll`，按条件查用索引配 `IDBKeyRange`；需要逐条处理或分页时用游标，靠 `continue` 前进、`advance` 跳页、计数器控制条数；更新和删除分别走 `put` 与 `delete`，批量操作用游标上的 `update` 和 `delete`。

最需要形成肌肉记忆的是两件事：一是仓库和索引只在 `onupgradeneeded` 里建；二是游标的 `onsuccess` 会触发多次，解决方式是判断 `cursor` 是否存在并继续调用 `continue`。把这两点搞对，剩下的增删改查都是同一套「事务、仓库、请求、事件」的重复组合。

---

⬅️ 上一篇：[WebSQL](/2026/12/05/duiyi/1728-interview-m05-005/) ｜ 下一篇：[File API](/2026/12/05/duiyi/1730-interview-m05-007/) ➡️ ｜ 返回模块 ｜ 所属合集
