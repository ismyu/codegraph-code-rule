# Dart / Flutter 特定规则

> 通用规则见 [`CLAUDE.md`](../../../CLAUDE.md)，本文件只列 Dart 特有。
> 适用：Dart 3.x + Flutter 3.x + Riverpod / Bloc / Provider / Dio。

---

## DT.1 `final` 优先于 `var`

| ❌ 错 | ✅ 对 |
|---|---|
| `class UserProfile { String id = ''; }` | `class UserProfile { final String id; ... }` |
| `late DateTime createdAt;` | 构造器必填 `required this.createdAt` |

`final` 字段让 codegraph 识别为不可变；`late` 隐藏初始化时机。

```dart
class UserProfile {
  final String id;
  final String email;
  final DateTime createdAt;

  const UserProfile({
    required this.id,
    required this.email,
    required this.createdAt,
  });
}

class UserService {
  final UserRepository _repository;
  const UserService(this._repository);
}
```

---

## DT.2 Dart 3 `sealed class` 表达受限继承

| ❌ 错 | ✅ 对 |
|---|---|
| `abstract class OrderResult { class Placed extends OrderResult {...} }`（任意继承） | `sealed class OrderResult { final class OrderPlaced extends OrderResult {...} }` |

```dart
sealed class OrderResult { const OrderResult(); }

final class OrderPlaced extends OrderResult {
  final Order order;
  const OrderPlaced(this.order);
}

final class PaymentDeclined extends OrderResult {
  final String reason;
  const PaymentDeclined(this.reason);
}

final class InvalidItems extends OrderResult {
  final List<String> missingSkus;
  const InvalidItems(this.missingSkus);
}

final result = await placeOrder(request);
switch (result) {
  case OrderPlaced(:final order): print('Placed: ${order.id}');
  case PaymentDeclined(:final reason): print('Declined: $reason');
  case InvalidItems(:final missingSkus): print('Missing: $missingSkus');
}
```

---

## DT.3 Widget 命名 `*Screen` / `*View`

| ❌ 错 | ✅ 对 |
|---|---|
| `class OrderList extends StatelessWidget { ... }` | `class OrderListScreen extends StatelessWidget { ... }` |

`codegraph search "name:*Screen kind:class"` 一次拿到所有页面。

```dart
class OrderListScreen extends StatelessWidget {
  const OrderListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final orderService = context.read<OrderService>();
    return Scaffold(
      appBar: AppBar(title: const Text('Orders')),
      body: StreamBuilder<List<Order>>(
        stream: orderService.watchAll(),
        builder: (context, snapshot) {
          if (!snapshot.hasData) return const Center(child: CircularProgressIndicator());
          return ListView.builder(
            itemCount: snapshot.data!.length,
            itemBuilder: (context, i) => OrderRowView(order: snapshot.data![i]),
          );
        },
      ),
    );
  }
}
```

---

## DT.4 Riverpod / Provider 状态管理

| ❌ 错 | ✅ 对 |
|---|---|
| `class OrderService { static OrderService? _instance; static get instance => _instance ??= OrderService(); }` | `final orderServiceProvider = Provider((ref) => OrderService(...));` |
| `class OrderList extends StatefulWidget { void _loadOrders() async { ... setState(...); } }` | `AsyncNotifierProvider` + `ref.watch` |

```dart
final orderListProvider = AsyncNotifierProvider<OrderListNotifier, List<Order>>(
  () => OrderListNotifier(),
);

class OrderListNotifier extends AsyncNotifier<List<Order>> {
  @override
  Future<List<Order>> build() async => ref.read(orderServiceProvider).listAll();
}

class OrderListScreen extends ConsumerWidget {
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final ordersAsync = ref.watch(orderListProvider);
    return ordersAsync.when(
      data: (orders) => ListView.builder(
        itemCount: orders.length,
        itemBuilder: (_, i) => OrderRowView(order: orders[i]),
      ),
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => Text('Error: $e'),
    );
  }
}
```

---

## DT.5 `Future` + `async/await` 不用 `.then()`

| ❌ 错 | ✅ 对 |
|---|---|
| `_paymentService.charge(amount).then((total) => _repository.save(...))` | `final total = await _paymentService.charge(amount); return _repository.save(...);` |
| `Completer<T>` 模拟 Future | `async` 函数返回 `Future<T>` |

---

## DT.6 Dio 拦截器 + Retrofit 不用裸 `http.get`

| ❌ 错 | ✅ 对 |
|---|---|
| `http.get(Uri.parse('https://api.example.com/orders'), headers: ...)` | `@RestApi() abstract class OrderApi { @GET('/orders') Future<List<OrderDto>> listAll(); }` |

```dart
@RestApi()
abstract class OrderApi {
  factory OrderApi(Dio dio, {String baseUrl}) = _OrderApi;

  @GET('/orders')
  Future<List<OrderDto>> listAll();

  @GET('/orders/{id}')
  Future<OrderDto> findById(@Path('id') String orderId);

  @POST('/orders')
  Future<OrderDto> create(@Body() CreateOrderRequestDto request);
}
```

---

## DT.7 自定义 `XxxException`

| ❌ 错 | ✅ 对 |
|---|---|
| `throw 'Order not found';`（字符串） | `throw OrderNotFoundException(orderId);` |
| `} catch (e) { print('Error: $e'); }`（通用） | `} on OrderNotFoundException catch (e) { ... }` |

```dart
class OrderNotFoundException implements Exception {
  final String orderId;
  OrderNotFoundException(this.orderId);
  @override
  String toString() => 'Order $orderId not found';
}
```

---

## DT.8 typedef 表达函数类型

| ❌ 错 | ✅ 对 |
|---|---|
| `Function validator;` | `typedef OrderValidator = String? Function(Order order);` |
| `Function.apply(fn, args)` | 直接 `fn(arg)` |

```dart
typedef OrderValidator = String? Function(Order order);
typedef OrderChangeListener = void Function(Order oldOrder, Order newOrder);
```

---

## DT.9 `mixin` 不用 `extends` 多重继承

| ❌ 错 | ✅ 对 |
|---|---|
| `mixin Loggable { ... }`（无限 mixin） | `mixin Loggable on Object { void logInfo(String msg) {...} }` |
| `class Svc extends BaseSvc with Loggable, Cacheable implements Iface` | `class Svc with Loggable, Cacheable<Order>`（避免多继承组合） |

```dart
mixin Loggable on Object {
  void logInfo(String message) { /* ... */ }
  void logError(String message, Object error) { /* ... */ }
}

class OrderService with Loggable {
  Future<Order> findById(String orderId) async {
    logInfo('Finding order $orderId');
    return _repository.findById(orderId);
  }
}
```

---

## DT.10 Dart 3 records 不用 `Map<String, dynamic>`

| ❌ 错 | ✅ 对 |
|---|---|
| `Map<String, dynamic> placeOrder(...) { return {'orderId': 'o-1', ...}; }` | `({String orderId, String userId}) summary = (orderId: 'o-1', userId: 'u-1');` |
| `List<dynamic> getStats() => ['o-1', 'u-1', 100];` | `typedef OrderSummary = ({String id, String userId, BigDecimal total});` |

```dart
typedef OrderSummary = ({String id, String userId, BigDecimal total});

Future<OrderSummary> placeOrder(CreateOrderRequest req) async {
  // ...
  return (id: 'o-1', userId: req.userId, total: total);
}
```

---

## 常见问题

**Q: `enum` vs `sealed class`？**
A: 简单值用 `enum OrderStatus { Pending, Placed }`；带数据用 `sealed class` + `final class`。

**Q: `dynamic` 影响搜索？**
A: 是。`Map<String, dynamic>` 字段完全不可见；用 record / data class。

**Q: Dart `mixin class` (Dart 3)？**
A: `mixin class Foo { ... }` 同时可被 `extends` 和 `with`；codegraph 识别为 `kind:mixin_class`。

**Q: `extension` 方法？**
A: `extension StringX on String { ... }` 添加的方法不进原类 qualified_name；agent 搜不到 `name:methodOnString`（要搜 extension 名）。
