# PHP 特定规则

> 通用规则见 [`CLAUDE.md`](../../../CLAUDE.md)，本文件只列 PHP 特有。
> 适用：PHP 8.x + Laravel / Symfony / Composer。

---

## PH.1 `declare(strict_types=1)` + 联合类型

| ❌ 错 | ✅ 对 |
|---|---|
| `public function findById($userId) { ... }` | `public function findById(string $userId): ?User { ... }` |

不启用 `strict_types` → 字符串和整数可能互转，codegraph 看到的是 `mixed`；联合类型 `?User` 进 signature。

```php
<?php

declare(strict_types=1);

namespace App\Services;

final class UserService
{
    public function findById(string $userId): ?User
    {
        return $this->repository->findById($userId);
    }
}
```

---

## PH.2 Laravel 路由用 `Route::resource`

| ❌ 错 | ✅ 对 |
|---|---|
| `Route::any('{path?}', function (string $path = '') { ... })`（通配） | `Route::apiResource('orders', OrderController::class)` |

```php
// routes/api.php
use App\Http\Controllers\Api\OrderController;

Route::apiResource('orders', OrderController::class);
Route::apiResource('orders.items', OrderItemController::class)->shallow();

Route::post('orders/{order}/refund', [OrderController::class, 'refund'])
    ->name('orders.refund');
```

`Route::apiResource` 让 codegraph 索引 5 个 RESTful 路由为 `kind:route`。

---

## PH.3 `final class` + 接口分离

| ❌ 错 | ✅ 对 |
|---|---|
| `class OrderService { ... }`（可继承） | `final class OrderService implements OrderServiceInterface` |

```php
final class OrderService implements OrderServiceInterface
{
    public function __construct(
        private readonly OrderRepository $orders,
        private readonly PaymentService $payments,
    ) {}

    public function place(PlaceOrderRequest $request): Order { ... }
}

interface OrderServiceInterface
{
    public function place(PlaceOrderRequest $request): Order;
}
```

---

## PH.4 constructor property promotion

| ❌ 错 | ✅ 对 |
|---|---|
| `private OrderRepository $orders;` + 传统 `__construct { $this->orders = $orders; }` | `public function __construct(private readonly OrderRepository $orders, ...) {}` |

```php
final readonly class CreateOrderRequest
{
    public function __construct(
        public string $userId,
        public array $items,
        public ?string $couponCode = null,
    ) {}
}

final class OrderService
{
    public function __construct(
        private readonly OrderRepository $orders,
        private readonly PaymentService $payments,
    ) {}
}
```

Promoted properties 让 codegraph 把构造器参数识别为 `kind:field`。

---

## PH.5 enum 代替常量类

| ❌ 错 | ✅ 对 |
|---|---|
| `final class OrderStatus { const PENDING = 'pending'; const CONFIRMED = 'confirmed'; ... }` | `enum OrderStatus: string { case Draft = 'draft'; case Pending = 'pending'; ... }` |

```php
enum OrderStatus: string
{
    case Draft = 'draft';
    case Pending = 'pending';
    case Confirmed = 'confirmed';
    case Shipped = 'shipped';
    case Cancelled = 'cancelled';

    public function canCancel(): bool
    {
        return match ($this) {
            self::Draft, self::Pending => true,
            default => false,
        };
    }
}
```

`codegraph search "kind:enum_member name:Pending"` 精准命中。

---

## PH.6 named arguments

| ❌ 错 | ✅ 对 |
|---|---|
| `$order = $this->orders->findBy($orderId, true, false, false, true);` | `$this->orders->findBy(id: $orderId, with: ['items', 'user']);` |
| `foreach ($order['items'] as $i) { $sku = $i['sku']; }` | `foreach ($order->items as $i) { $sku = $i->sku; }` |

named arguments 让 codegraph 把参数名索引到 `codegraph_node` 输出。

---

## PH.7 构造器注入不用 `app()` / `App::make()`

| ❌ 错 | ✅ 对 |
|---|---|
| `$orders = app('orders'); $order = $orders->place(...);` | 构造器参数 `(private readonly OrderService $orders)` |

```php
final class OrderController
{
    public function __construct(
        private readonly OrderService $orders,
    ) {}

    public function store(StoreOrderRequest $request): JsonResponse
    {
        $order = $this->orders->place($request->toDto());
        return response()->json($order, 201);
    }
}
```

服务定位器切断依赖追踪。

---

## PH.8 自定义异常类

| ❌ 错 | ✅ 对 |
|---|---|
| `throw new \Exception("Order $id not found");` | `throw new OrderNotFoundException($orderId);` |
| `trigger_error("Order not found", E_USER_ERROR);` | 自定义异常 `extends \DomainException` |

```php
final class OrderNotFoundException extends \DomainException
{
    public function __construct(public readonly string $orderId)
    {
        parent::__construct("Order {$orderId} not found");
    }
}
```

---

## PH.9 typed property + `readonly`

| ❌ 错 | ✅ 对 |
|---|---|
| `private $cache;` （无类型） | `private ?UserProfile $cache = null;` |
| `final class UserProfile { public string $id; }` | `final readonly class UserProfile { public function __construct(public string $id, ...) {} }` |

类型化字段让 codegraph 拿到精确类型。

---

## PH.10 `match` 代替 `switch`

| ❌ 错 | ✅ 对 |
|---|---|
| `switch ($current) { case 'draft': return 'pending'; ... }` | `match ($current) { OrderStatus::Draft => OrderStatus::Pending, ... }` |

`match` 是表达式（返回 value），codegraph 能识别分支；`switch` 是语句，codegraph 不深入 case 内部。

```php
final class OrderStateMachine
{
    public function next(OrderStatus $current): OrderStatus
    {
        return match ($current) {
            OrderStatus::Draft => OrderStatus::Pending,
            OrderStatus::Pending => OrderStatus::Confirmed,
            OrderStatus::Confirmed => OrderStatus::Shipped,
            OrderStatus::Shipped, OrderStatus::Cancelled
                => throw new InvalidStateTransition($current),
        };
    }
}
```

---

## 常见问题

**Q: `array` 形参怎么索引？**
A: `array $items` 进 signature 为 `array`；用 PHPDoc `@param User[] $items` 让 `codegraph_search "User[]"` 命中（取决于 codegraph 解析器）。

**Q: trait 怎么索引？**
A: `trait` 索引为 `kind:trait`；`class S { use T; }` 建 `uses:T` 边。

**Q: `__call` / `__callStatic` 魔术方法？**
A: 动态分发不可见，避免用。

**Q: `composer` 自动加载影响？**
A: 不影响。`use App\Services\UserService;` 进 `imports` 边。
