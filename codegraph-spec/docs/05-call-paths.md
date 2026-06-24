# 05 - 调用路径（Call Paths）

> 通用规则见 [`CLAUDE.md`](../../CLAUDE.md)，本文件只列调用路径专项。
> 适用所有语言。

---

## CP.1 避免字符串 callback 注册

| ❌ 错 | ✅ 对 |
|---|---|
| `setTimeout('handleTimeout', 1000)` | `setTimeout(handleTimeout, 1000)` |
| `eventBus.on('user:created', 'onUserCreated')` | `eventBus.on('user:created', onUserCreated)` |
| `app.post('/orders', 'createOrderHandler')` | `app.post('/orders', createOrderHandler)` |

字符串 callback 完全不可见（见 `00-capability-matrix.md §9.1`）。

---

## CP.2 避免注册中心模式（service locator）

| ❌ 错 | ✅ 对 |
|---|---|
| `const services = { payment: new PaymentService(), ... }`<br>`await services.payment.charge(order)` | 构造器注入：`constructor(private readonly paymentService: PaymentService) {}` |

```typescript
export class OrderService {
  constructor(
    private readonly paymentService: PaymentService,
    private readonly inventoryService: InventoryService,
  ) {}

  async placeOrder(order: Order): Promise<OrderResult> {
    const payment = await this.paymentService.charge(order);
    const inventory = await this.inventoryService.reserve(order.items);
    return { order, payment, inventory };
  }
}
```

注册中心让依赖变**运行时数据**，codegraph 无法静态追踪。

---

## CP.3 避免动态方法调用

| ❌ 错 | ✅ 对 |
|---|---|
| `handlers[eventName]()`（计算属性） | `const handler = handlers[eventName]; handler(event)` |
| `getattr(obj, name)()` | 直接属性访问 |
| `eval('methodName()')` | 重写为静态调用 |

```typescript
// ❌ 动态属性访问
const event = 'login';
const handler = handlers[event];  // 计算属性
handler(event);

// ❌ 反射
const methodName = 'process' as keyof Service;
service[methodName]();
```

反射调用限定在框架要求的场景（如 ORM、依赖注入容器），且方法名是字面量。

---

## CP.4 避免继承链过深

| ❌ 错 | ✅ 对 |
|---|---|
| `AdminUserService extends PremiumUserService extends BaseUserService extends BaseService`（4 层） | 浅继承（≤ 3 层）+ 组合：`UserService extends BaseService` + `private readonly hasher: PasswordHasher` |

深继承让 `extends` / `overrides` 边变深，agent 解析「这个方法到底是谁的」时成本高。

---

## CP.5 使用框架识别模式

| ❌ 错 | ✅ 对 |
|---|---|
| `const routes = { '/orders/:id': 'getOrderHandler' }`<br>`handlers[routes[req.path]](req, res)` | 框架识别：`app.get('/orders/:id', getOrderHandler)` |

各框架正确写法：

```typescript
// Express
app.get('/orders/:id', getOrderHandler);
app.post('/orders', createOrderHandler);
```

```java
// Spring Boot
@GetMapping("/orders/{id}")
public Order getOrder(@PathVariable String id) { ... }
```

```python
# Django
urlpatterns = [path('orders/<int:id>', views.get_order)]

# FastAPI
@app.get("/orders/{order_id}")
async def get_order(order_id: str): ...
```

```typescript
// React Router (v6)
<Route path="/orders/:id" element={<OrderPage />} />
```

详见 `per-language/<lang>.md` 各语言路由章节。

---

## CP.6 避免中间件链过长

| ❌ 错 | ✅ 对 |
|---|---|
| 单个路由 `authenticate(req, res, () => { validateRequest(req, res, () => { rateLimit(...) }) })`（嵌套回调） | 数组声明：`app.post('/orders', authenticate, validateRequest(createOrderSchema), rateLimit({max:10}), handler)` |

```typescript
// ✅ 清晰中间件链
app.post('/orders',
  authenticate,
  validateRequest(createOrderSchema),
  rateLimit({ max: 10, windowMs: 60000 }),
  createOrderHandler,
);
```

单个路由 / 请求的中间件 ≤ 5 层；中间件职责单一；中间件顺序显式（数组声明）。

---

## CP.7 状态机显式建模

| ❌ 错 | ✅ 对 |
|---|---|
| `if (status === 'draft' && items.length > 0) { ... }`<br>`if (status === 'pending' && paymentConfirmed) { ... }`（散落） | `enum OrderStatus` + `Record<OrderStatus, OrderStatus[]>` 转移表 |

```typescript
export class Order {
  private status: OrderStatus;

  transitionTo(next: OrderStatus): void {
    const allowed = OrderTransitions[this.status];
    if (!allowed.includes(next)) {
      throw new Error(`Cannot transition from ${this.status} to ${next}`);
    }
    this.status = next;
  }
}

const OrderTransitions: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.Draft]: [OrderStatus.Pending, OrderStatus.Cancelled],
  [OrderStatus.Pending]: [OrderStatus.Confirmed, OrderStatus.Cancelled],
  [OrderStatus.Confirmed]: [OrderStatus.Shipped, OrderStatus.Cancelled],
  [OrderStatus.Shipped]: [],
  [OrderStatus.Cancelled]: [],
};
```

状态机如果分散在多处 if/else，codegraph 看不到完整转移图。

---

## CP.8 错误传播显式

| ❌ 错 | ✅ 对 |
|---|---|
| `try { ... } catch (err) { /* 静默忽略 */ }` | `class OrderNotFoundError extends Error` + `catch (err) { if (err instanceof OrderNotFoundError) { ... } throw err }` |
| `const order = await repo.findById(id)!`（非空断言） | `if (!order) throw new OrderNotFoundError(id)` |

```typescript
export class OrderNotFoundError extends Error {
  constructor(public readonly orderId: string) {
    super(`Order ${orderId} not found`);
    this.name = 'OrderNotFoundError';
  }
}

export class OrderService {
  async findById(id: string): Promise<Order> {
    const order = await this.repository.findById(id);
    if (!order) throw new OrderNotFoundError(id);
    return order;
  }
}

// 调用方
try {
  const order = await orderService.findById(id);
} catch (err) {
  if (err instanceof OrderNotFoundError) {
    return res.status(404).json({ error: 'Not found' });
  }
  throw err;
}
```

错误流也是 call-path 的一部分。显式错误类型让 codegraph 能跟踪「哪些函数可能抛哪些错」。

---

## CP.9 避免魔法字符串映射

| ❌ 错 | ✅ 对 |
|---|---|
| `const handlers = { create: handler1, update: handler2 }`<br>`await handlers[command.type](command)` | `switch (command.type) { case 'create': return this.createOrder(command); ... }` |

```typescript
export class OrderCommandHandler {
  async execute(command: OrderCommand): Promise<void> {
    switch (command.type) {
      case 'create': return this.createOrder(command);
      case 'update': return this.updateOrder(command);
      case 'cancel': return this.cancelOrder(command);
    }
  }
}
```

字符串 → 函数映射是动态分发，codegraph 看不到关联。

---

## 常见问题

**Q：ORM 内部用了反射，影响吗？**
A: 不影响你的代码。ORM（TypeORM、Sequelize、Hibernate）是库代码，你不直接调用反射。只要业务代码用显式 API（如 `repo.find({ where: { id } })`），codegraph 就能追踪。

**Q：DI 容器（NestJS、Spring）影响吗？**
A: 不影响。DI 容器在运行时解析依赖，但类之间的 `extends`/`implements`/`type_of` 边仍由代码定义。codegraph 通过类型推断 DI 关系。

**Q：React Hook 影响吗？**
A: 不影响。React Hook（`useState`、`useEffect`）由 React 库识别为合成边（`react-render` 合成边）。codegraph 能追踪 `setState` → `render`。

**Q：Generator / async iterator 影响吗？**
A: 不影响 call-path。codegraph 识别为 `function` 节点。`yield` 和 `next()` 调用都进 `calls` 边。

**Q：事件订阅字符串 `'user:created'` 是「字符串 callback」吗？**
A: 事件名字符串本身不进 FTS，但传**函数引用**就不是字符串 callback。`eventBus.on('user:created', onUserCreated)` 是对的；`eventBus.on('user:created', 'onUserCreated')` 是错的。