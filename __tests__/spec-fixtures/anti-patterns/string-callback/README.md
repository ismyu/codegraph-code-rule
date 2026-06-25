# string-callback — 字符串 callback 切断追踪

> 覆盖规则：[`06-anti-patterns.md §A4 字符串 callback / 动态分发`](../../../codegraph-spec/docs/06-anti-patterns.md)

## 实测结论

| 查询 | bad.ts | good.ts |
|---|---|---|
| 节点数 | 14 | 15 |
| `kind:function` | 10 | 7 |
| `kind:interface` | 0 | 1 |
| `codegraph callees main` | ❌ **空** | ✅ 含 onReady / onError / cleanupExpired / pollQueue / flushBuffer |
| `codegraph query "handlers"` | ⚠️ 找到对象但无 method 引用 | ✅ 找到对象 + 3 method 引用 |

**关键证据**：

- `setTimeout('cleanupExpired', 5000)` 中的 `'cleanupExpired'` 是字符串字面量 —— codegraph **不会**回查符号表
- `handlers[action](data)` 是动态属性访问 —— 即使 `action` 类型是 `'create' | 'update' | 'delete'`，codegraph 也不做 narrowing
- 结果：`main` 函数体的 callees 完全为空，agent 看 `main` 看不到任何下游调用

## 根因

codegraph 静态分析：
- 字符串字面量是"裸值"，无法关联到符号
- `obj[key]` 的 key 在运行时才解析，codegraph 无法模拟全部 key 空间

## 修复

```ts
// ❌ 反例
setTimeout('cleanup', 5000);            // 字符串
handlers[action](data);                  // 动态属性
require(`./strategies/${name}`);         // 动态导入
eval(code);                              // 完全不可追踪

// ✅ 正例
setTimeout(cleanup, 5000);               // 函数引用
switch (action) {                        // 静态分发
  case 'create': return handlers.create(data);
  case 'update': return handlers.update(data);
}
import { strategyA } from './strategies/a';  // 显式导入
```

## 验证脚本

```bash
node ../../../codegraph-spec/scripts/verify-spec.mjs src/ --rules=string-callback,dynamic-method-call
```