---
disableNunjucks: true
title: "结合PostgreSQL进行实时推荐与搜索"
date: 2026-11-29 22:14:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# 结合PostgreSQL进行实时推荐与搜索

实时推荐的意思不是离线跑批，也不是预先算好一张静态推荐表，而是：用户每次发起请求，系统在很短的时间内基于当前输入与画像动态计算并返回最合适的结果。打开电商 App 搜一部 iPhone，页面立刻给出匹配商品；浏览了几个高端安卓机，信息流马上出现类似机型；输入一句话，立刻得到最相关的内容，这些体验的背后都是同一条链路。

很多系统用一堆组件拼这条链路：Elasticsearch 做全文、FAISS 做向量、特征服务、排序服务各管一段。PG 的玩法是把全文检索、语义检索、业务过滤和排序全部放进同一个数据库：一条 SQL 完成，无跨组件搬运。这一节用一个 5 万商品的电商库把这条链路完整跑一遍，所有 SQL 与结果都在 PostgreSQL 16 + pgvector 0.8.7 容器实测。

## 一、数据模型：三张表撑起推荐闭环

实时推荐的系统定位里，PG 同时扮演业务数据库与向量检索引擎。核心流程是：用户发起请求，数据库用 SQL 加 pgvector 完成 Top-K 相似度检索，叠加 `WHERE category = 'phone'` 这类业务过滤，再按热度、时效做排序打分。可选的外围组件只有两个：应用层缓存提升响应，连接池（如 PgBouncer）在请求量大时收敛连接，因为 PG 是进程模型，每个连接一个进程，高并发场景连接池几乎是标配。本节演示为了简洁不引入这些组件。

三张表构成最小闭环：

```sql
CREATE TABLE products (
    id BIGSERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT,
    price NUMERIC(10,2),
    popularity INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    embedding vector(8),
    tsv tsvector GENERATED ALWAYS AS
        (setweight(to_tsvector('english', title || ' ' || coalesce(description,'')), 'A')) STORED
);

CREATE TABLE user_profiles (
    user_id BIGSERIAL PRIMARY KEY,
    name TEXT,
    pref_category TEXT,
    embedding vector(8)          -- 用户画像向量
);

CREATE TABLE user_events (
    event_id BIGSERIAL PRIMARY KEY,
    user_id BIGINT,
    product_id BIGINT REFERENCES products(id),
    event_type TEXT,             -- view / click / purchase
    event_time TIMESTAMP DEFAULT NOW()
);
```

商品表里最值得一提的是 tsv 生成列：`GENERATED ALWAYS AS ... STORED` 让标题与描述一旦写入就自动完成分词加权，后面做全文检索不用手动维护任何触发器。embedding 用 8 维是为演示方便，实际业务按嵌入模型输出 384、768、1536 维即可。造数环节用十个商品模板（iPhone、Galaxy、小米、索尼耳机、宜家椅子、戴森吸尘器、MacBook 等）循环生成 5 万条商品，价格在各自类别的合理区间内随机，向量随机填充；再插入两个用户画像（alice 偏好 phone，bob 偏好 furniture）与几条 view/click/purchase 行为。

## 二、索引：三种索引各就各位

```sql
CREATE INDEX products_tsv_idx  ON products USING gin (tsv);
CREATE INDEX products_emb_ivf  ON products USING ivfflat (embedding vector_cosine_ops) WITH (lists = 200);
CREATE INDEX products_emb_hnsw ON products USING hnsw (embedding vector_cosine_ops);
```

5 万行的实测账本（容器环境）：

```text
GIN 索引：        构建 0.8s， 592kB
IVFFlat 索引：    构建 1.3s，3440kB
HNSW 索引：       构建  11s，  16MB
```

与前文的结论严丝合缝：HNSW 的构建时间比 IVFFlat 慢了近十倍、体积大近五倍，换来的是更高召回与无需重建的增量写入。两个向量索引都用 `vector_cosine_ops`，与查询里使用的余弦运算符 `<=>` 严格配套，距离运算符与运算符类不匹配时，优化器是无法用这个索引去满足 ORDER BY 的。

## 三、查询一：业务过滤加向量 Top-K

最经典的推荐形态：先按业务条件缩小范围，再按语义相似度取前 K。「找 500 到 1500 元之间的手机，与查询向量最接近的 5 个」：

```sql
WITH q AS (SELECT '[0.5,0.1,0.2,0.9,0.85,0.1,0.2,0.1]'::vector AS qv)
SELECT id, title, category, price, round((embedding <=> q.qv)::numeric, 4) AS dist
FROM products, q
WHERE category = 'phone' AND price BETWEEN 500 AND 1500
ORDER BY embedding <=> q.qv
LIMIT 5;
```

```text
  id   |        title         | category |  price  | dist
 46731 | Apple iPhone 15 Pro  | phone    | 1245.80 | 0.0043
 11763 | Samsung Galaxy S24   | phone    | 1046.51 | 0.0097
 46424 | Apple iPhone 15 Pro  | phone    | 1262.09 | 0.0274
 29427 | Samsung Galaxy S24   | phone    |  511.87 | 0.0354
 16387 | Samsung Galaxy S24   | phone    |  748.89 | 0.0387
```

执行计划值得细看：

```text
QUERY PLAN（EXPLAIN ANALYZE）
Limit (actual rows=5)
  ->  Index Scan using products_emb_ivf on products (actual rows=5)
        Order By: (embedding <=> '[0.5,0.1,...]'::vector)
        Filter: ((price >= 500) AND (price <= 1500) AND (category = 'phone'::text))
        Rows Removed by Filter: 8
Execution Time: 0.094 ms
```

IVFFlat 索引按距离顺序吐出候选，价格与类别的过滤在行上追加（这一批只过滤掉 8 行），整个查询 0.094 毫秒。对比同一张表上无法使用向量索引的形态（全表扫描加过滤加排序），耗时 27 毫秒，相差约 300 倍，这就是索引生效后的实时检索能力。这正是上一章 pre-filter 与 post-filter 的实战形态：索引扫描走的是后过滤路线，本例过滤选择率高（约四分之一的候选能通过），结果既快又准；当过滤条件苛刻到把候选全部滤光时，就该请出迭代扫描了。

## 四、查询二：全文与语义的混合打分

第二个查询把 ts_rank 与向量距离揉进一个分数：既要求标题描述里命中 smartphone 或 camera（词面相关），又要求与查询向量语义接近，二者加权求和：

```sql
WITH q AS (SELECT '[0.9,0.1,0.2,0.8,0.75,0.1,0.3,0.2]'::vector AS qv)
SELECT id, title,
       round((0.6 * (1.0 / (1.0 + (embedding <=> q.qv)))
            + 0.4 * ts_rank(tsv, to_tsquery('english', 'smartphone | camera')))::numeric, 4)
       AS hybrid_score
FROM products, q
WHERE tsv @@ to_tsquery('english', 'smartphone | camera')
ORDER BY hybrid_score DESC
LIMIT 5;
```

```text
  id   |       title        | hybrid_score
 26343 | Apple iPhone 15 Pro |       0.8363
  3906 | Apple iPhone 15 Pro |       0.8324
  3674 | Apple iPhone 15 Pro |       0.8279
  1202 | Apple iPhone 15 Pro |       0.8277
 46424 | Apple iPhone 15 Pro |       0.8254
```

`1.0 / (1.0 + 距离)` 把余弦距离压成 0 到 1 的相似度分，ts_rank 提供全文相关度分，6 比 4 加权后语义略占主导。权重配比完全是业务决策：重语义就把 0.6 调大，重词面命中就偏向 ts_rank。

## 五、查询三：相关性之外，还要热度与时效

真实推荐不能只看相似：十年前的爆款不该排在新品前面。把热度（popularity）与时效（recency）引进打分：

```sql
WITH q AS (SELECT '[0.5,0.1,0.2,0.9,0.85,0.1,0.2,0.1]'::vector AS qv)
SELECT id, title,
       round((0.55 * (1.0 / (1.0 + (embedding <=> q.qv)))      -- 语义相似度，权重 0.55
            + 0.25 * ln(1.0 + popularity)                     -- 热度，对数压缩防垄断
            + 0.20 * exp(-extract(epoch FROM (NOW() - created_at))
                         / 86400.0 / 30.0)                    -- 时效，30 天半衰的指数衰减
             )::numeric, 4) AS final_score
FROM products, q
WHERE category IN ('phone', 'laptop')
ORDER BY final_score DESC
LIMIT 5;
```

```text
  id   |       title       | final_score
  2734 | Xiaomi 14 Ultra   |     2.9936
 27844 | Xiaomi 14 Ultra   |     2.9805
 38969 | MacBook Pro 14    |     2.9479
 33519 | Xiaomi 14 Ultra   |     2.9427
 15371 | Xiaomi 14 Ultra   |     2.9409
```

三处细节都是 PG 原生函数：`ln(1.0 + popularity)` 用对数压缩热度，避免爆款垄断整个榜单；`exp(-天数/30)` 是指数衰减，越新的商品值越接近 1，越旧越趋近 0。语义加热度加时效的三因子排序，正是新闻资讯流、电商榜单、内容推荐（热榜类产品）的标准配方，而这套计算不需要任何外部排序服务，SQL 里顺手就写了。

## 六、查询四：两阶段个性化推荐

最后把用户画像与行为数据接进来，形成经典的两阶段推荐：第一阶段用业务逻辑与行为召回候选，第二阶段用向量相似度精排：

```sql
WITH user_vec AS (                     -- 用户画像向量
    SELECT embedding AS qv FROM user_profiles WHERE name = 'alice'
),
fav AS (                               -- 从行为表推断最近爱看的类别
    SELECT p.category, count(*) AS hits
    FROM user_events e JOIN products p ON p.id = e.product_id
    WHERE e.user_id = 1
    GROUP BY p.category
    ORDER BY hits DESC LIMIT 2
),
cand AS (                              -- 第一阶段：召回候选集
    SELECT p.id, p.title, p.category, p.embedding <=> u.qv AS dist
    FROM products p, user_vec u
    WHERE p.category = (SELECT pref_category FROM user_profiles WHERE name = 'alice')
       OR p.category IN (SELECT category FROM fav)
)
SELECT id, title, category, round(dist::numeric, 4) AS dist
FROM (SELECT DISTINCT ON (id) id, title, category, dist FROM cand ORDER BY id, dist) d
ORDER BY dist
LIMIT 5;
```

```text
  id   |       title        | category | dist
 23974 | Apple iPhone 15 Pro | phone    | 0.0120
 10330 | Xiaomi 14 Ultra     | phone    | 0.0200
  7697 | Apple iPhone 15 Pro | phone    | 0.0228
 38306 | Xiaomi 14 Ultra     | phone    | 0.0236
 38607 | Apple iPhone 15 Pro | phone    | 0.0246
```

alice 的画像向量与偏好类别圈出候选，行为表推断的兴趣类别做兜底，DISTINCT 去重后按画像向量距离排序，一个千人千面的推荐接口就这样成形。WITH 子查询让每个阶段的职责清晰可读，后续要加去重、打散、业务过滤，都是在对应 CTE 里追加一行条件的事。

## 小结

- 实时推荐的本质：请求时刻动态生成查询向量，业务过滤、全文检索、向量检索与排序在同一个 PG 里用一条 SQL 完成；
- 三张表最小闭环：products（商品 + 嵌入向量 + 生成列 tsv）、user_profiles（画像向量）、user_events（行为流）；tsv 用 GENERATED ALWAYS 自动维护；
- 索引实测：GIN 0.8s/592kB，IVFFlat 1.3s/3.4MB，HNSW 11s/16MB。向量索引必须与查询的距离运算符配套（cosine 查询配 vector_cosine_ops）；
- 业务过滤加向量 Top-K 实测 0.094ms（索引扫描带后过滤），无索引形态 27ms，相差约 300 倍；
- 混合打分三种配方：词面与语义加权（ts_rank + 距离倒数）、三因子（语义 0.55 + ln 热度 0.25 + exp 时效 0.20）、两阶段个性化（画像与行为召回候选，向量精排）；
- PG 在这里的独特价值：一套底座承担传统搜索、语义搜索、实时排序与个性化推荐，中小规模直接用，大规模做核心组件，无需维护一堆独立检索系统。

下一节进入收官实战：把这套能力组装成一个完整的智能问答系统。
