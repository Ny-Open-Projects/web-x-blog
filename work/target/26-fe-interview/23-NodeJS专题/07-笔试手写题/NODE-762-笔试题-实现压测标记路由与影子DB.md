---
title: [NODE-762] 笔试题——实现压测影子路由（DB/MQ 影子化）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-762：手写影子路由

**需求与边界**：
- 需求：全链路压测影子化（NODE-717）——① ALS 标记贯穿（x-loadtest——NODE-670 同构）；② DB 影子路由（表名替换 t_order → t_order_shadow）；③ MQ 影子 topic（topic_suffix）；④ 下游调用影子 header 透传（全链——NODE-717）。
- 边界：① 表名替换的可靠方式（ORM 层 hook——不是正则改 SQL）；② 影子数据清理（定时任务——NODE-689 增长治理）；③ 接入门禁（新存储影子路由验证——SCN-717）。

**答**：
```javascript
// 影子开关：带 x-loadtest 的请求在 ALS 里打标记，后面各层都看它
function installShadowMode(app, { tenantCtx, sequelize, axios, mq }) {
  app.use((req, res, next) => {
    if (req.headers['x-loadtest'])
      tenantCtx.run({ ...tenantCtx.getStore(), shadow: true }, next);   // ALS 标记
    else next();
  });
  // ORM 层影子路由：Sequelize 取表名只认 Model.getTableName()，在 beforeFind / beforeCreate 里改 options.tableName 不生效
  for (const model of Object.values(sequelize.models)) {
    const getTableName = model.getTableName.bind(model);
    model.getTableName = () => {
      const name = getTableName();                     // 查、写都从这里取表名
      if (!tenantCtx.getStore()?.shadow) return name;
      return typeof name === 'string' ? `${name}_shadow`   // t_order → t_order_shadow
        : { ...name, tableName: `${name.tableName}_shadow` };
    };
  }
  axios.interceptors.request.use(cfg => {              // 下游透传
    if (tenantCtx.getStore()?.shadow) cfg.headers['x-loadtest'] = '1';   // 全链透传
    return cfg;
  });
  return {
    async publish(topic, payload) {                    // MQ 影子 topic
      const t = tenantCtx.getStore()?.shadow ? `${topic}_shadow` : topic;
      await mq.publish(t, payload);                    // 影子队列
    },
  };
}
// 影子数据清理（增长治理——NODE-689）：影子表只在压测期间有意义，定期清
function scheduleShadowCleanup(cron, shadowModels) {
  cron('0 5 * * *', () => Promise.all(shadowModels.map(m => m.destroy({ where: {}, truncate: true }))));
}
```

**评分点**:
- ALS 标记 + ORM hook 影子路由（非正则改 SQL——可靠性）。
- MQ 影子 topic + 下游 header 透传（全链——NODE-717）。
- 影子数据清理（增长治理——NODE-689）。
- 接入门禁意识（新存储未接入影子 = 污染生产）。
