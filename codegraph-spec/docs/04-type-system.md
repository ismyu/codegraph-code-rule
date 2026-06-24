# 04 - 类型系统（Type System）

> 通用规则见 [`CLAUDE.md`](../../CLAUDE.md)，本文件只列类型系统专项。
> 适用所有语言。

---

## T.1 所有公共 API 必须有显式类型注解

| ❌ 错 | ✅ 对 |
|---|---|
| `async function findById(id) { ... }`（无类型） | `async function findById(id: string): Promise<User \| null> { ... }` |

```typescript
export class UserService {
  private repository: UserRepository;  // ← type_of 边建立
  private logger: Logger;

  constructor(deps: UserServiceDeps) {
    this.repository = deps.repository;
    this.logger = deps.logger;
  }

  async findById(id: string): Promise<User | null> {
    return this.repository.findById(id);  // ← 类型已知 → repository::findById
  }
}
```

无类型注解 → `type_of` 边缺失 → agent 无法推断 `obj.method()` 的 `method` 在哪个类上。

**反例**（隐式 any）：

```typescript
export class UserService {
  private repository;  // any
  async findById(id) { return this.repository.findById(id); }
}
// → type_of 边全部缺失
```

---

## T.2 避免 `as any` 和 `@ts-ignore`

| ❌ 错 | ✅ 对 |
|---|---|
| `function parseConfig(raw: any): Config` | `function parseConfig(raw: unknown): Config` + 类型守卫 |
| `value as any` | `value as Config`（具体类型） |
| `// @ts-ignore` | 修类型，不逃逸 |

```typescript
function parseConfig(raw: unknown): Config {
  if (!isConfigObject(raw)) {
    throw new Error('Invalid config');
  }
  return raw;
}

function isConfigObject(obj: unknown): obj is Config {
  return typeof obj === 'object' && obj !== null && 'apiKey' in obj;
}
```

`as any` 把类型节点抹掉，codegraph 看到的是 `any` → 推断失效。

---

## T.3 显式 extends / implements 关系

| ❌ 错 | ✅ 对 |
|---|---|
| `class PgUserRepo { findById() {} save() {} }`（鸭子类型） | `class PgUserRepo implements UserRepository { findById() {} save() {} }` |

```typescript
export interface Repository<T> {
  findById(id: string): Promise<T | null>;
  save(entity: T): Promise<T>;
}

export class PostgresUserRepository implements Repository<User> {
  async findById(id: string): Promise<User | null> { ... }
  async save(user: User): Promise<User> { ... }
}
```

`extends`/`implements` 边是 codegraph 建立**调用多态解析**的关键（`src/resolution/name-matcher.ts:442-484` conformance fallback）。鸭子类型无法被静态分析。

---

## T.4 泛型参数命名语义化

| ❌ 错 | ✅ 对 |
|---|---|
| `class Repository<T, K = string>`（无语义） | `class Repository<TEntity, TId = string>` |
| `type Result<A, B = Error>` | `type Result<TSuccess, TError = Error>` |

```typescript
export class Repository<TEntity, TId = string> {
  findById(id: TId): Promise<TEntity | null>;
  save(entity: TEntity): Promise<TEntity>;
}

export type Result<TSuccess, TError = Error> =
  | { ok: true; value: TSuccess }
  | { ok: false; error: TError };
```

泛型参数虽然在 codegraph 里只是文本，但 `signature` 字段进 FTS。语义化泛型名让 `codegraph search` 能匹配业务领域。

不嵌套过多泛型（≤ 2 层）。

---

## T.5 避免深度类型操作

| ❌ 错 | ✅ 对 |
|---|---|
| `function createOrder(input: Omit<Order, 'id' \| 'createdAt' \| 'status'> & { status?: 'draft' \| 'pending' }): Order` | 命名别名：`type CreateOrderInput = Omit<Order, 'id' \| 'createdAt'>` |

```typescript
export type UserId = string & { readonly __brand: 'UserId' };
export type OrderId = string & { readonly __brand: 'OrderId' };

export type CreateOrderInput = Omit<Order, 'id' | 'createdAt'>;

export function createOrder(input: CreateOrderInput): Order { ... }
```

不滥用 `as` 类型断言（必要时用类型守卫替代）；不写超过 3 层的 `keyof` / `infer` / `Pick` / `Omit` 嵌套。

---

## T.6 enum vs 联合类型

| ❌ 错 | ✅ 对 |
|---|---|
| `type OrderStatus = 'draft' \| 'pending' \| 'confirmed' \| ...`（字符串联合） | `enum OrderStatus { Draft = 'draft', Pending = 'pending', ... }` |

```typescript
// ✅ enum 用于状态
export enum OrderStatus {
  Draft = 'draft',
  Pending = 'pending',
  Confirmed = 'confirmed',
  Shipped = 'shipped',
  Cancelled = 'cancelled',
}

// ✅ 联合类型用于简单标签
export type Environment = 'development' | 'staging' | 'production';
```

`enum` 在 codegraph 里生成 `enum` 节点 + `enum_member` 节点，FTS 命中率高。`type` 联合不进 `enum_member` 节点。

---

## T.7 依赖注入类型显式

| ❌ 错 | ✅ 对 |
|---|---|
| `import { db } from '../db'` + 全局单例 | 构造器参数类型显式标注 + `readonly` |

```typescript
export interface UserServiceDeps {
  repository: UserRepository;
  logger: Logger;
  eventBus: EventBus;
}

export class UserService {
  constructor(private readonly deps: UserServiceDeps) {}

  async findById(id: string): Promise<User | null> {
    return this.deps.repository.findById(id);
  }
}
```

依赖注入让 codegraph 通过构造参数类型建立清晰的 `type_of` 边链。

---

## 常见问题

**Q：Python 类型注解？**
A: 完全适用，语法不同：

```python
# ✅
def find_by_id(user_id: str) -> Optional[User]: ...

# ❌ 无注解
def find_by_id(user_id): ...
```

**Q：Go 隐式 interface satisfaction？**
A: 不影响 codegraph。Go 的 `interface` 节点还是会建立。Go 编译器通过结构匹配识别实现，codegraph 也按相同逻辑（看方法集匹配）。

**Q：Java 泛型擦除？**
A: codegraph 能索引到原始类型（`List`、`Map`），泛型参数信息有限。T.4 的语义化命名对此帮助更大。

**Q：`type` vs `interface`（TS）？**
A: 描述对象/函数形状用 `interface`（可扩展、可 implements）；描述联合/交叉类型用 `type`。不要两者混用描述同一概念。

codegraph 把 `type X = ...` 和 `interface X {}` 都识别为 `type_alias` 节点，但语义略有差异。

**Q：泛型 ≤ 2 层是硬限制吗？**
A: 是软限制。`Map<string, List<User>>` 2 层 OK；3 层以上 codegraph 仍能索引但 FTS 噪声大。