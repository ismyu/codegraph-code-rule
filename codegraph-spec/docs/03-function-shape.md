# 03 - 函数形态（Function Shape）

> 通用规则见 [`CLAUDE.md`](../../CLAUDE.md)，本文件只列函数形态专项。
> 适用所有语言。

---

## F.1 函数体 ≤ 50 行

| ❌ 错 | ✅ 对 |
|---|---|
| `process()` 内联 validation / pricing / persist / notify（250 行） | `process()` 调 `this.validate()` / `this.price()` / `this.persist()` / `this.notify()` |

```typescript
export class OrderProcessor {
  async process(order: Order): Promise<ProcessedOrder> {
    this.validateOrder(order);
    const validated = this.enrichWithPricing(order);
    return this.persistOrder(validated);
  }

  private validateOrder(order: Order): void {
    if (!order.items.length) throw new Error('Empty order');
    if (!order.userId) throw new Error('Missing user');
  }

  private enrichWithPricing(order: Order): PricedOrder {
    const subtotal = this.calculateSubtotal(order.items);
    const tax = this.calculateTax(subtotal);
    return { ...order, subtotal, tax, total: subtotal + tax };
  }

  private persistOrder(order: PricedOrder): Promise<ProcessedOrder> {
    return this.repository.save(order);
  }
}
```

**为什么**：来源 `src/mcp/tools.ts:3297-3300` explore 输出限制单文件字符数。巨型函数 → explore 输出片段 → 必须 `Read` 才能看完整 → 违反「一次调用拿到准确上下文」目标。

经验值：
- <500 文件项目：~18K 字符/单 explore，~3800 字符/文件
- ≥15K 文件项目：~38K 字符/单 explore，~7000 字符/文件

---

## F.2 避免过深嵌套

| ❌ 错 | ✅ 对 |
|---|---|
| `if (a) { if (b) { if (c) { if (d) { ... } } } }`（4 层） | early return + guard clause |

```typescript
// ✅ early return
export function processOrder(order: Order): Result {
  if (!order) return { ok: false, reason: 'missing_order' };
  if (!order.items?.length) return { ok: false, reason: 'empty_items' };
  if (!order.userId) return { ok: false, reason: 'missing_user' };

  return doProcess(order);  // 主逻辑保持在顶层
}
```

函数嵌套层级 ≤ 3 层；≥ 4 层立即拆分。

---

## F.3 避免函数作为字符串值（callback 注册）

| ❌ 错 | ✅ 对 |
|---|---|
| `setTimeout('handleLogin', 100)`（字符串） | `setTimeout(handleLogin, 100)` |
| `eventBus.on('login', 'handleLogin')` | `eventBus.on('login', handleLogin)` |
| `form.addEventListener('submit', 'handleSubmit')` | `form.addEventListener('submit', handleSubmit)` |

字符串函数名**完全不可见**；裸函数名通过 function_ref 解析有「唯一性优先」约束（多候选会被放弃）。

---

## F.4 避免闭包和 inline 箭头函数作为业务关键路径

| ❌ 错 | ✅ 对 |
|---|---|
| `list.filter(item => { /* 5+ 行复杂逻辑 */ })` | 命名方法 + 直接引用：`list.filter(this::isValidItem)` |

```typescript
class CheckoutFlow {
  async start(items: CartItem[]): Promise<Order> {
    const validated = items.map(item => this.validateItem(item));  // 纯转换 OK
    return this.persistOrder(validated);  // 关键逻辑在命名函数
  }

  private validateItem(item: CartItem): ValidatedItem {
    if (!item.productId) throw new Error('Invalid item');
    return { ...item, price: this.lookupPrice(item.productId) };
  }
}
```

codegraph `extractMethod` 对箭头函数作为 class 字段有专门识别（`onClick = () => {...}` 识别为 `Foo::onClick`），但 inline lambda 没有专门的命名。

---

## F.5 参数数量 ≤ 5 个

| ❌ 错 | ✅ 对 |
|---|---|
| `sendEmail(to, from, subject, body, isHtml, attachments, ccList, bccList)`（8 个） | `sendEmail({ to, from, subject, body, isHtml, attachments, ccList, bccList })`（options 对象） |

```typescript
export async function sendEmail(options: {
  to: string;
  subject: string;
  body: string;
  attachments?: Attachment[];
  retryPolicy?: RetryPolicy;
}): Promise<EmailResult> { ... }
```

`signature` 进 FTS5（`schema.sql:103`）。参数过多时 `signature` 过长 → FTS token 噪声；agent `codegraph_node` 看到长签名可能漏掉关键参数。

---

## F.6 函数职责单一（SRP）

| ❌ 错 | ✅ 对 |
|---|---|
| `loginAndLogMetricsAndSendEmailAndUpdateCache(email, password)`（4 件事） | `login()` / `logMetrics()` / `sendEmail()` / `updateCache()` 各一个 |

```typescript
class AuthService {
  async login(email: string, password: string): Promise<Session> { ... }
  async logout(sessionId: string): Promise<void> { ... }
  async refreshToken(refreshToken: string): Promise<Session> { ... }
}
```

函数名描述「做什么」（verb + noun），不描述「怎么做的细节」。复杂流程拆分为有命名的步骤。

---

## 常见问题

**Q：什么是「巨型函数」？**
A: 经验值：
- > 50 行：影响 explore 输出预算
- > 100 行：必须拆分
- > 200 行：基本无法被 codegraph 完整呈现

**Q：纯算法函数（如数学计算）能超过 50 行吗？**
A: 能，纯函数即使长也容易理解。但**业务逻辑函数**不能。判断标准：如果函数里 50% 以上是 if/try/业务规则 → 拆。

**Q：async/await 影响吗？**
A: 不影响。async 函数和普通函数在 codegraph 里都是同一个 `function`/`method` 节点。

**Q：Generator / async generator 呢？**
A: codegraph 识别为 `function` 节点（TypeScript），qualified_name 正常。`yield` / `next()` 调用都进 `calls` 边。

**Q：参数 ≤ 5 个是硬性规定吗？**
A: 是软限制。options 对象也是参数，只是聚合了。`signature` 仍进 FTS。

**Q：单个 lambda 多行能拆吗？**
A: 提取为命名方法；codegraph 才能建独立 method 节点。