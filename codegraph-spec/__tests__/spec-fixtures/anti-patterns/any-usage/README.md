# any-usage — `any` / `as any` / `@ts-ignore` 切断类型追踪

> 覆盖规则：[`06-anti-patterns.md §A5 any 使用`](../../../codegraph-spec/docs/06-anti-patterns.md)

## 实测结论

| 查询 | bad.ts | good.ts |
|---|---|---|
| `codegraph_node findUser` signature | `(id: any): any` | `(id: string): User \| null` |
| `codegraph_node parseConfig` signature | `(text: any): any` | `(text: string): Config` |
| `codegraph_node processOrder` signature | `(order: Order): any` | `(order: Order): number` |
| `codegraph query "User"` | ⚠️ 命中空接口（无字段） | ✅ 命中 interface + 3 fields |
| `codegraph query "OrderItem"` | ❌ No results（被 any 遮蔽） | ✅ 命中 interface + 2 fields |

**关键证据**：

- `function findUser(id: any): any` —— codegraph 记录的 signature 是 `(id: any): any`
- agent 看 `findUser` 时不知道：
  - `id` 期望什么类型
  - 返回什么结构
- 整个调用链上的类型信息全部丢失

- 对比 good.ts：`findUser(id: string): User | null`
- agent 立即知道：传 string，可能返回 null 或 User 对象
- 还能搜到 `User` interface 节点，看完整字段定义

## 根因

`any` 在 TypeScript 类型系统里是"逃生舱"：
- 任意值可赋给 `any` 参数
- `any` 可赋给任意类型
- codegraph 看到 `any` 就**忠实记录 `any`**，不推断实际值

## 修复

```ts
// ❌ 反例
function parseConfig(text: any): any { ... }
const x = data as any;

// ✅ 正例 1：显式类型
function parseConfig(text: string): Config { ... }

// ✅ 正例 2：边界处用 unknown + 类型守卫
function parseJson(raw: unknown): Config {
  if (typeof raw !== 'object' || raw === null) throw new ValidationError('json');
  return raw as Config;
}

// ✅ 正例 3：动态加载用显式映射
const PLUGIN_MAP: Record<string, () => Promise<Plugin>> = {
  analytics: () => import('./plugins/analytics'),
};
```

## 验证脚本

```bash
node ../../../codegraph-spec/scripts/verify-spec.mjs src/ --rules=any-usage
```