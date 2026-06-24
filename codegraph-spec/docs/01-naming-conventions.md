# 01 - 命名规范（Naming Conventions）

> 通用规则见 [`CLAUDE.md`](../../CLAUDE.md)，本文件只列命名专项。
> 适用所有语言。

---

## N.1 命名空间完整且一致

| ❌ 错 | ✅ 对 |
|---|---|
| `module.exports = { findById, delete }`（聚合） | `export class UserService { static findById(); static delete(); }` |
| `export default { Foo }`（默认聚合） | `export class Foo {}` |
| `namespace Auth { export function sign() {} }` | 文件路径作命名空间（`src/auth/jwt.ts` 导出 `sign`） |

```typescript
export class UserService {
  static findById(id: string): User | null { ... }
  static delete(id: string): void { ... }
}
// qualified_name: UserService::findById / UserService::delete
```

`qualified_name = Namespace::Symbol`。匿名导出 → 符号挂到根级 → 搜不到清晰边界。

---

## N.2 避免命名歧义（同名方法跨多个 class）

| ❌ 错 | ✅ 对 |
|---|---|
| `src/utils/date.ts` 与 `src/utils/text.ts` 都导出 `function format()` | 拆到不同命名空间：`DateUtils.format()` / `TextUtils.format()` |

```typescript
// src/orders/OrderService.ts
export class OrderService { delete(id: string) { ... } }

// src/users/UserService.ts
export class UserService { delete(id: string) { ... } }

// qualified_name: OrderService::delete / UserService::delete（不冲突）
```

修复方法：把顶层函数挂到命名空间/类下，或按「领域 + 行为」命名（`OrderProcessor.process` 不只是 `Processor.process`）。

---

## N.3 搜索友好标识符

| ❌ 错 | ✅ 对 |
|---|---|
| `function procUR(fd): User` | `function processUserRegistration(formData: RegistrationForm): User` |
| `function vldEml(em): boolean` | `function validateEmailAddress(email: string): boolean` |
| `function calcOT(it): Money` | `function calculateOrderTotal(items: CartItem[]): Money` |

短缩写 → FTS token 模糊 → 召回多但精度低；完整命名 → token 清晰 → 召回少但精度高。

> FTS5 支持 prefix 查询（`auth*`），所以 `codegraph search "name:auth"` 仍匹配 `authenticate`/`authorize`。但**短前缀歧义大**，长命名歧义小。

---

## N.4 常量 / 枚举命名规范

| ❌ 错 | ✅ 对 |
|---|---|
| `enum OrderStatus { pending = 'pending', CONFIRMED = 'confirmed', Shipped = 'shipped', cAnCeLlEd = 'cancelled' }`（混用） | `enum OrderStatus { Pending, Confirmed, Shipped, Cancelled }`（PascalCase 一致） |

按语言惯例：
- TS / JS / Python / Go / Java / Rust / C#：常量 `UPPER_SNAKE`，枚举 PascalCase
- 不混用（同一项目一种风格）

```typescript
export enum OrderStatus {
  Pending = 'PENDING',
  Confirmed = 'CONFIRMED',
  Shipped = 'SHIPPED',
  Cancelled = 'CANCELLED',
}
// qualified_name: OrderStatus::Pending / ::Confirmed / ...
```

---

## N.5 参数命名反映意图

| ❌ 错 | ✅ 对 |
|---|---|
| `function apply(o: Order, c: string): Order` | `function applyDiscount(order: Order, discountCode: string): Order` |
| `function send(u: User, o: EmailOptions)` | `function sendWelcomeEmail(user: User, options: EmailOptions)` |

参数名携带领域语义。`signature` 进 FTS5，参数命名清晰让「找函数 → 看哪些参数」的查询更准。

避免单字母参数（`i`、`j`、`x`）—— codegraph 能索引但搜索召回差。

---

## N.6 导出一致（具名导出）

| ❌ 错 | ✅ 对 |
|---|---|
| `export default { UserService, OrderService }`（默认聚合） | `export { UserService } from './UserService'` |
| `export * from './UserService'`（通配重新导出） | `export { UserService } from './UserService'`（具名） |

```typescript
// src/orders/index.ts — 显式具名导出
export { OrderService } from './OrderService';
export { OrderController } from './OrderController';
export type { Order, OrderItem, OrderStatus } from './types';
```

`export *` 让 codegraph 无法静态确定重新导出的符号名；默认导出会丢失对象结构信息。

---

## N.7 避免魔术字符串作为函数引用

| ❌ 错 | ✅ 对 |
|---|---|
| `setTimeout('handler', 100)`（字符串名） | `setTimeout(handler, 100)` |
| `window['handleLogin']()` | `window.handleLogin()` |
| `eventBus.on('login', 'handleLogin')` | `eventBus.on('login', handleLogin)` |

字符串里的标识符不进 FTS，也不可被引用解析器识别。

---

## 常见问题

**Q：为什么 codegraph 对超长短命名也能搜索？**
A: FTS5 支持 prefix（`auth*`）匹配 `authenticate`/`authorize`/`authMiddleware`。短前缀歧义大，长命名歧义小。

**Q：能用中文命名吗？**
A: 不建议。codegraph 的 token 解析正则 `src/mcp/tools.ts:2386` 要求 `[A-Za-z_$][\w$]*`，中文标识符不会作为 token 解析，搜索失效。

**Q：React 组件命名约定？**
A: PascalCase 必须。`function MyComponent()` 和 `class MyComponent` 都识别为 `kind:component`，文件名 `<MyComponent>.tsx` 也可识别。

**Q：`a` / `b` / `cb` / `fn1` 这类短名影响搜索？**
A: 仍可搜到，但召回噪声大。完整命名 FTS token 精确 → 召回少精度高。

**Q：参数 `i` / `j` 单字母能用吗？**
A: `signature` 进 FTS → `name:i` 命中大量循环变量。建议仅用于内部循环，公开 API 用语义名。