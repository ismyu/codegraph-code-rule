# anonymous-export — 匿名 default export 切断索引

> 覆盖规则：[`06-anti-patterns.md §A1 匿名 default export`](../../../codegraph-spec/docs/06-anti-patterns.md)

## 实测结论

| 查询 | bad.ts | good.ts |
|---|---|---|
| `codegraph query "createUser"` | ❌ **No results found** | ✅ 命中 UserService::create |
| `codegraph query "UserService"` | ❌ **No results found** | ✅ 命中 class 节点 + 5 method 节点 |
| 节点数 | 10 | 28 |
| `kind:function` | 2（`main`、被 type 推断遮蔽的） | 1 |
| `kind:class` | 0 | 5 |
| `kind:method` | 0 | 14 |
| `kind:interface` | 7 | 7 |

**关键证据**：

1. `export default { createUser: ..., updateUser: ..., ... 12 个 handler }` —— 12 个具名函数**全部消失**
2. `export default class { ... }` —— 整个类在搜索里**完全找不到**
3. `export default function (req) { ... }` —— 连函数体都不可见

## 根因

codegraph 对 `export default <expr>` 的解析策略：
- **聚合对象**：把对象字面量当成一个整体 expression，**不展开对象的 method shorthand**
- **匿名 class/function**：没有名字 → `qualified_name` 为空 → FTS5 索引不到

## 修复

```ts
// ❌ 反例
export default {
  createUser: (d) => ...,
  updateUser: (d) => ...,
};
export default class { ... }
export default function (req) { ... }

// ✅ 正例：每个 handler 都是具名 class 的 method
export class UserService {
  create(d: UserInput): User { ... }
  update(d: UserInput): User { ... }
}
export class GreetingHandler {
  constructor(public name: string) {}
  greet(): string { ... }
}
export function handle(req: Request): Response { ... }
```

## 验证脚本

```bash
node ../../../codegraph-spec/scripts/verify-spec.mjs src/ --rules=anonymous-export
```