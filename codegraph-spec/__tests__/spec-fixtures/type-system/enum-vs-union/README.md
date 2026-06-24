# enum-vs-union — 字符串 union vs enum

> 覆盖规则：[`06-anti-patterns.md §B2 字符串字面量 union`](../../../codegraph-spec/docs/06-anti-patterns.md)

## 实测结论

| 查询 | bad.ts (type union) | good.ts (enum) |
|---|---|---|
| 节点数 | 6 | 15 |
| `kind:type_alias` | 1（Status） | 0 |
| `kind:enum` | 0 | 2（Status + Priority） |
| `kind:enum_member` | 0 | 8（4 + 4） |
| `codegraph query "Status.Pending"` | ⚠️ 只返回 type_alias 节点 | ✅ 命中 enum_member Pending |
| `codegraph query "Pending"` | ⚠️ 模糊匹配 Status type | ✅ **精准**命中 enum_member Pending |
| `codegraph query "Archived"` | ❌ 搜不到 | ✅ 命中 enum_member Archived |

**关键证据**：

- `type Status = 'pending' | 'active' | 'done' | 'archived'` —— codegraph 看到 **1 个 type_alias 节点**
- 4 个 string literal `'pending'` / `'active'` 等不被当作独立节点索引
- agent 搜 `Pending` 找不到 `enum_member` —— 无法做 "列出所有状态"的查询

- `enum Status { Pending = 'pending', ... }` —— codegraph 看到 **1 个 enum 节点 + 4 个 enum_member 节点**
- 每个 member 都有独立的 `qualified_name`（`Status::Pending`）和可搜索的 name

## 修复

```ts
// ❌ 反例：type alias 不展开 member
type Status = 'pending' | 'active' | 'done' | 'archived';
if (s === 'pending') { ... }    // 'pending' 是裸字符串

// ✅ 正例：enum 展开 member，每个都是独立节点
enum Status {
  Pending = 'pending',
  Active = 'active',
  Done = 'done',
  Archived = 'archived',
}
if (s === Status.Pending) { ... }  // codegraph 能看到 Status.Pending 引用
```

## 验证脚本

```bash
node ../../../codegraph-spec/scripts/verify-spec.mjs src/ --rules=string-status-type
```