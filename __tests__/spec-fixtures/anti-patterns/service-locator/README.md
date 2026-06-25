# service-locator — 全局服务定位器切断追踪

> 覆盖规则：[`06-anti-patterns.md §A2 服务定位器`](../../../codegraph-spec/docs/06-anti-patterns.md)

## 实测结论

| 查询 | bad.ts | good.ts |
|---|---|---|
| 节点数 | 7 | 25 |
| `kind:function` | 5 | 1 |
| `kind:class` | 0 | 5 |
| `kind:method` | 0 | 14 |
| `kind:interface` | 0 | 4 |
| `codegraph callees createUser` | ❌ **No callees found** | ✅ 4 个 method（insert / set / info / send） |
| `codegraph query "UserService"` | ❌ No results found | ✅ 命中 class 节点 + 所有 method |

**关键证据**：

- bad.ts 的 5 个业务函数（`getUser` / `createUser` / `updateUser` / `deleteUser` / `listUsers`）**全是顶层 function**
- 它们都通过 `Services.db.query(...)` / `Services.cache.set(...)` 调用依赖 —— codegraph **完全看不到**这些调用关系
- `codegraph callees createUser` 直接返回 "No callees found"，即使函数体里有 4 处函数调用

## 根因

```ts
export const Services = {
  db: { query: ..., insert: ... },        // 嵌套对象
  cache: { get: ..., set: ... },
};
```

codegraph 把 `Services` 当成一个普通聚合对象，对 `Services.db.query(...)` 的解析停在 `Services` 这一层，**不下钻到 `.db.query`**。这是为了避免无限展开嵌套对象。

## 修复

```ts
// ✅ 显式接口
export interface UserRepository {
  findById(id: string): Promise<unknown>;
  insert(data: ...): Promise<unknown>;
}

// ✅ 构造器注入
export class UserService {
  constructor(
    private repo: UserRepository,
    private cache: CacheClient,
    private logger: Logger,
    private mailer: Mailer,
  ) {}
  async createUser(...) {
    await this.repo.insert(...);    // codegraph 能看到 this.repo.insert
    this.cache.set(...);             // 完整依赖链
  }
}
```

## 验证脚本

```bash
node ../../../codegraph-spec/scripts/verify-spec.mjs src/ --rules=service-locator
```