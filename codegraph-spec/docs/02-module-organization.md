# 02 - 模块组织（Module Organization）

> 通用规则见 [`CLAUDE.md`](../../CLAUDE.md)，本文件只列模块组织专项。
> 适用所有语言。

---

## M.1 文件路径 = 命名空间

| ❌ 错 | ✅ 对 |
|---|---|
| `src/utils.ts`（3000 行业务混杂） | `src/orders/OrderService.ts`、`src/users/UserService.ts`、`src/auth/jwt.ts` |
| `src/helpers/index.ts`（桶） | 按 domain 拆：`src/orders/OrderService.ts` 等 |

```
src/
├── orders/
│   ├── OrderService.ts          # exports OrderService
│   ├── OrderController.ts
│   └── types.ts                 # exports Order, OrderItem, OrderStatus
├── users/
│   ├── UserService.ts
│   └── UserRepository.ts
└── auth/
    └── jwt.ts                   # exports verifyJwt, signJwt
```

`filePath` + `qualified_name` 分开存。清晰的文件路径 → `path:src/orders` 过滤时立刻收敛。

---

## M.2 避免跨语言同义命名

| ❌ 错 | ✅ 对 |
|---|---|
| TS `Apple` 和 Swift `Apple`（同名） | TS `AppleWebClient` / Swift `AppleAppClient`（领域限定） |

codegraph 用 `LANGUAGE_FAMILY` 门控跨语言解析（同家族互通，跨家族严格隔离）。但**人眼**看到 `Apple` 可能跨语言混淆。

```typescript
// src/web/AppleWebClient.ts (web family)
export class AppleWebClient { ... }
```

```swift
// src/ios/AppleAppClient.swift (apple family)
public class AppleAppClient { ... }
```

---

## M.3 避免重新导出聚合桶

| ❌ 错 | ✅ 对 |
|---|---|
| `export * from './UserService'`<br>`export * from './OrderController'` | `export { UserService } from './UserService'`<br>`export { OrderController } from './OrderController'` |

```typescript
// src/orders/index.ts — 显式具名导出
export { OrderService } from './OrderService';
export { OrderController } from './OrderController';
export type { Order, OrderItem, OrderStatus } from './types';
```

顶层 barrel 文件最多 5–10 个具名 export。

---

## M.4 避免循环导入

| ❌ 错 | ✅ 对 |
|---|---|
| `a.ts` ↔ `b.ts`（双向 import） | 单向 DAG：提取共享类型到 `types.ts` 或 mediator 模式 |
| `a.ts` import `b.ts` 用于类型 | `import type { X } from '../b'`（仅类型） |

```typescript
// ✅ import type 仅类型依赖
// src/orders/OrderService.ts
import type { User } from '../users/types';
import { UserService } from '../users/UserService';

export class OrderService {
  async createOrder(userId: string, items: CartItem[]): Promise<Order> {
    const user = await UserService.findById(userId);
    ...
  }
}
```

循环导入在 TS/JS 里被 codegraph 解析为双向引用，运行时是 undefined。`codegraph_callees` 丢失节点。

---

## M.5 内部私有实现放 `internal/` / `_private/`

| ❌ 错 | ✅ 对 |
|---|---|
| `src/orders/pricing.ts` 公共导出 + `_privateHelperForOrderService()` 混杂 | `src/orders/_internal/pricing.ts` 显式私有目录 |

```typescript
// src/orders/_internal/pricing.ts
export function calculateSubtotal(items: CartItem[]): Money { ... }
export function applyTax(subtotal: Money): Money { ... }

// src/orders/OrderService.ts
import { calculateSubtotal, applyTax } from './_internal/pricing';
```

`export` 标记建立 `exports` 边。私有不导出 → 不会被外部引用 → 也不会被 agent 当作「接口」误判。

---

## M.6 domain → application → infrastructure 三层

| ❌ 错 | ✅ 对 |
|---|---|
| `src/orders/OrderService.ts` 直接 import `PostgresOrderRepository` | 依赖单向：infra → application → domain（domain 不依赖任何上层） |

```
src/
├── domain/                    # 实体 + 接口（无依赖）
│   ├── orders/
│   │   ├── Order.ts
│   │   ├── OrderStatus.ts
│   │   └── OrderRepository.ts  # 接口
│   └── users/
│       ├── User.ts
│       └── UserRepository.ts
├── application/               # 用例编排
│   ├── orders/
│   │   └── OrderService.ts
│   └── users/
│       └── UserService.ts
└── infrastructure/            # 持久化 / HTTP 实现
    ├── persistence/
    │   └── PostgresOrderRepository.ts
    └── http/
        └── OrderController.ts
```

清晰的分层让 `contains` 边呈稳定树状结构，`path:src/domain/orders` 过滤拿到完整业务模型。

---

## M.7 核心类型放被引用最多的模块

| ❌ 错 | ✅ 对 |
|---|---|
| `src/utils/core-types.ts`（核心类型被 orders/users 引用但放叶子位置） | `src/core/types.ts`（公共类型放核心） |

```
src/
├── core/                       # 核心（被 100+ 文件引用）
│   ├── types.ts
│   └── errors.ts
├── features/
│   ├── orders/
│   └── users/
└── utils/                      # 叶子（依赖 features）
    └── formatDate.ts
```

`imports` 边方向是单向（from → to）。核心类型放叶子位置会让所有引用「绕道」，agent 调用路径变长。

---

## 常见问题

**Q：什么算「清晰的命名空间」？**
A: 满足任一即可：
- 文件夹结构映射到命名空间（TS namespace / Python package / Java package）
- 文件夹里只有一个主类（Go 风格）
- 文件夹名 = 业务域（`orders/`、`users/`）

**Q：能用 `index.ts` 作为 barrel？**
A: 可以，但只用具名导出，且不循环依赖。最佳实践：`index.ts` 只作为「对外门面」，内部模块不要互相通过 `index.ts` 导入。

**Q：单文件能放多个类吗？**
A: TS/JS 可以（如 `src/orders/types.ts` 放 `Order`、`OrderItem`、`OrderStatus`），但前提是它们语义上是一组（值对象 + 状态枚举）。否则拆开。

**Q：循环导入一定是错误的吗？**
A: 不是，但 `codegraph_callees` 会丢失节点。建议单向 DAG + 共享类型提取。