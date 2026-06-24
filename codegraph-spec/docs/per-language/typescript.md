# TypeScript / JavaScript 特定规则

> 通用规则见 [`CLAUDE.md`](../../../CLAUDE.md)，本文件只列 TS/JS 特有。

---

## TS.1 class 字段 vs 方法

| ❌ 错 | ✅ 对 |
|---|---|
| 字段值类型混用（function / object 混在一起） | 函数值字段 → method；数据字段 → property |

```typescript
export class Fonts {
  count = 0;                           // property
  defaults = { size: 12 };             // property
  onScroll = () => { ... };            // method (Fonts::onScroll)
  onClick = throttle(() => { ... });    // method (HOF 包装也算)
}
```

---

## TS.2 具名导出

| ❌ 错 | ✅ 对 |
|---|---|
| `export default class { ... }` | `export class UserService { ... }` |
| `export default { UserService, OrderService }` | `export class UserService {}`<br>`export class OrderService {}` |

---

## TS.3 `interface` vs `type` 各司其职

| 用 `interface` | 用 `type` |
|---|---|
| 对象/函数形状 | 联合 / 交叉 / 工具类型 |

```typescript
export interface User { id: string; email: string }      // shape
export type Result<T, E = Error> =                       // union
  | { ok: true; value: T }
  | { ok: false; error: E };
```

---

## TS.4 `strict: true` 必须

```json
// tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "exactOptionalPropertyTypes": true
  }
}
```

---

## TS.5 显式函数返回类型

| ❌ 错 | ✅ 对 |
|---|---|
| `async function find(id) { ... }` | `async function find(id: string): Promise<User \| null> { ... }` |

`codegraph signature` 字段依赖返回类型做 FTS 命中。

---

## TS.6 JSX/TSX 组件命名

| ❌ 错 | ✅ 对 |
|---|---|
| `export function orderForm() { return <form/> }` | `export function OrderForm() { return <form/> }` |
| `export default function OrderForm() {...}` | `export function OrderForm() {...}` |

PascalCase + `export` 才被识别为 `kind:component`。

---

## TS.7 React Hooks

- 自定义 Hook 以 `use` 开头（`useUser`、`useOrderList`）
- Hook 文件放 `hooks/` 子目录

---

## TS.8 装饰器工厂链

| ❌ 错 | ✅ 对 |
|---|---|
| `@Foo(Bar(Baz(options)))`（3 层） | `@Foo @Bar`（≤ 2 层） |
| `Bar(Baz())` 内部调用链不可见 | 装饰器嵌套 ≤ 2 层 |

```typescript
@Controller('/orders')
@UseGuards(AuthGuard)
export class OrderController { ... }
```

---

## TS.9 避免 namespace

| ❌ 错 | ✅ 对 |
|---|---|
| `namespace Auth { export function sign() {} }` | 文件路径作命名空间（`src/auth/jwt.ts` 导出 `sign`） |

ES 模块 + 文件路径 = 清晰的 `qualified_name`。

---

## TS.10 避免动态属性

| ❌ 错 | ✅ 对 |
|---|---|
| `Object.assign(target, dynamicSource)` | 显式赋值 |
| `Reflect.ownKeys(obj)` + `obj[key]` | `Object.keys` + 已知 key 列表 |

---

## TS.11 `readonly` 标记不变量

- 字段和参数尽量 `readonly`
- 字面量对象用 `as const`

---

## 常见问题

**Q: `declare` / ambient 类型影响搜索？**
A: 不影响。`node_modules/@types/` 默认忽略；项目内 `.d.ts` 保持类型清晰即可。

**Q: `as const` 影响搜索？**
A: 不影响。类型断言，codegraph 看文本。

**Q: `function*` 生成器函数？**
A: 识别为 `function` 节点，`yield` / `next()` 进 `calls` 边。

**Q: 跨文件 namespace 合并？**
A: 按文件分别建节点，agent 搜同名可能拿多个结果。避免 namespace。