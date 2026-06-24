# error-swallow — 空 catch + 字符串 error 切断追踪

> 覆盖规则：[`06-anti-patterns.md §A7 错误吞掉`](../../../codegraph-spec/docs/06-anti-patterns.md)

## 实测结论

| 查询 | bad.ts | good.ts |
|---|---|---|
| 节点数 | 6 | 18 |
| `kind:function` | 4 | 1 |
| `kind:class` | 0 | 4 |
| `kind:method` | 0 | 8 |
| `codegraph query "NotFoundError"` | ❌ No results found | ✅ 命中 class 节点 |
| `codegraph query "Error"` | ⚠️ 只匹配 generic | ✅ 命中 NotFoundError / ValidationError / DatabaseError 三个具名类 |

**关键证据**：

- bad.ts 的 `throw new Error('parse failed')` —— codegraph 看到的只是一个 `Error` 构造调用，**原始 error 类型信息丢失**
- 空 `catch (e) { return null; }` —— error 处理路径在 call graph 里**完全消失**
- agent 看 `fetchUser` 看不到它会抛出什么类型的 error，无法用 `errors.As` / `instanceof` 模式匹配处理

## 根因

- `throw new Error(msg)` 中 `Error` 是 JS 内置类型，codegraph 不展开
- 字符串 error（`throw new Error('order not found')`）没有任何结构化信息

## 修复

```ts
// ✅ 自定义 error 类型（codegraph 能索引成 class 节点）
export class NotFoundError extends Error {
  constructor(public resource: string) { super(`${resource} not found`); }
}
export class ValidationError extends Error {
  constructor(public field: string) { super(`${field} invalid`); }
}

// ✅ 调用方用 instanceof 分流
try {
  return await userService.fetchUser(id);
} catch (e) {
  if (e instanceof NotFoundError) return { code: 404 };
  if (e instanceof ValidationError) return { code: 400 };
  throw e;
}
```

agent 看到 `kind:class NotFoundError` 节点 + `kind:method handleRequest` 节点，就能推断完整 error 处理路径。

## 验证脚本

```bash
node ../../../codegraph-spec/scripts/verify-spec.mjs src/ --rules=error-swallow
```