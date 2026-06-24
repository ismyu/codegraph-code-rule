# Fixture 实测结果（自动生成）

> 由 `scripts/run-fixtures.mjs` 自动生成于 2026-06-24T15:21:36.666Z

## 总览

| Fixture | 文件 | 节点 | 边 | function | class/struct | method | interface | route |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| anti-patterns/string-callback | bad.ts | 14 | 13 | 10 | 0 | 0 | 0 | 0 |
| anti-patterns/string-callback | good.ts | 15 | 17 | 7 | 0 | 0 | 1 | 0 |

## 关键差异（bad vs good）

| Fixture | 节点差异 (good − bad) | 边差异 (good − bad) | method 差异 |
|---|---:|---:|---:|
| anti-patterns/string-callback | +1 | +4 | 0 |

## 每个 fixture 的实测说明

### anti-patterns/string-callback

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


