# Kotlin 特定规则

> 通用规则见 [`CLAUDE.md`](../../../CLAUDE.md)，本文件只列 Kotlin 特有。
> 适用：Kotlin 1.9+ + Android Jetpack Compose / Spring Boot / Ktor / Exposed。

---

## KT.1 `data class` 表达值类型

| ❌ 错 | ✅ 对 |
|---|---|
| `class User { var id = ""; var email = "" }` | `data class User(val id: String, val email: String)` |

```kotlin
data class User(
    val id: String,
    val email: String,
    val createdAt: Instant,
)

data class Order(
    val id: String,
    val userId: String,
    val items: List<OrderItem>,
    val total: BigDecimal,
    val status: OrderStatus,
)
```

`codegraph search "kind:data_class"` 一次拿到所有值类型。

---

## KT.2 `sealed class` / `sealed interface` 受限继承

| ❌ 错 | ✅ 对 |
|---|---|
| `open class OrderResult { class Placed(...) ... }`（任意继承） | `sealed interface OrderResult { data class Placed(...) : OrderResult; ... }` |

```kotlin
sealed interface OrderResult {
    data class Placed(val order: Order) : OrderResult
    data class PaymentDeclined(val reason: String) : OrderResult
    data class InvalidItems(val missing: List<String>) : OrderResult
}

fun placeOrder(request: CreateOrderRequest): OrderResult = when {
    request.items.isEmpty() -> OrderResult.InvalidItems(request.items.map { it.sku })
    else -> {
        val total = calculateTotal(request.items)
        OrderResult.Placed(Order(id = UUID.randomUUID().toString(), userId = request.userId, total = total, status = OrderStatus.Pending))
    }
}

when (val result = placeOrder(req)) {
    is OrderResult.Placed -> { /* ... */ }
    is OrderResult.PaymentDeclined -> { /* ... */ }
    is OrderResult.InvalidItems -> { /* ... */ }
}
```

编译期穷尽 `when` = 自动发现遗漏 case。

---

## KT.3 coroutine `suspend` 不用 Thread / callback

| ❌ 错 | ✅ 对 |
|---|---|
| `Thread { val o = orderRepository.saveSync(...); callback(o) }.start()` | `suspend fun place(req: CreateOrderRequest): Order { ... }` |
| RxJava `Observable<Order>` 订阅 | `Flow<T>` 冷流 |

```kotlin
class OrderService(
    private val orderRepository: OrderRepository,
    private val paymentService: PaymentService,
) {
    suspend fun place(request: CreateOrderRequest): Order {
        val total = paymentService.charge(request.amount)
        return orderRepository.save(request.toOrder(total = total))
    }

    fun watchOrders(userId: String): Flow<Order> = flow {
        while (currentCoroutineContext().isActive) {
            emit(orderRepository.findLatest(userId))
            delay(5.seconds)
        }
    }
}
```

---

## KT.4 `object` / `companion object` 不用 `@JvmStatic`

| ❌ 错 | ✅ 对 |
|---|---|
| `class Money { companion object { @JvmStatic fun zero() = ... } }` | `class Money { companion object { fun zero() = ... } }` |
| 全局 `static` 字段 | `object OrderMetrics { private val count = AtomicLong(0) }` |

```kotlin
data class Money(val amount: BigDecimal, val currency: String) {
    companion object {
        val ZERO: Money = Money(BigDecimal.ZERO, "USD")
        fun parse(s: String): Money { ... }
    }
}

object OrderMetrics {
    private val placedCount = AtomicLong(0)
    fun recordPlaced() { placedCount.incrementAndGet() }
    fun current(): Long = placedCount.get()
}
```

`@JvmStatic` 让同一方法在 Kotlin 和 Java 索引方式不同。

---

## KT.5 Composable 命名 PascalCase + `*Screen` / `*View`

| ❌ 错 | ✅ 对 |
|---|---|
| `@Composable fun orderList(orders: List<Order>)` | `@Composable fun OrderListScreen(orders: List<Order>, onOrderClick: (Order) -> Unit)` |
| `findViewById` | `LazyColumn` + `items` |

```kotlin
@Composable
fun OrderListScreen(
    orders: List<Order>,
    onOrderClick: (Order) -> Unit,
    modifier: Modifier = Modifier,
) {
    LazyColumn(modifier = modifier) {
        items(orders, key = { it.id }) { order ->
            OrderRowView(order = order, onClick = { onOrderClick(order) })
        }
    }
}
```

`codegraph search "Composable:true kind:function"` 一次拿到所有 UI。

---

## KT.6 `val` 优先于 `var`

| ❌ 错 | ✅ 对 |
|---|---|
| `class Order { var id = ""; var status = Pending; ... 10 var }` | `data class Order(val id: String, val status: OrderStatus)` |
| `lateinit var order: Order`（ViewModel） | 构造器必填 / 显式 `var` + lazy |

`lateinit var` 隐藏初始化时机问题。

---

## KT.7 `explicitApi()` + 显式可见性

| ❌ 错 | ✅ 对 |
|---|---|
| `class OrderService(...) { suspend fun place(...) }`（implicit public） | `kotlin { explicitApi() }` + 显式 `public` / `internal` / `private` |

```kotlin
// build.gradle.kts
kotlin {
    explicitApi()
}

class OrderService internal constructor(
    private val orderRepository: OrderRepository,
) {
    suspend fun place(request: CreateOrderRequest): Order { ... }
    fun cancel(orderId: String): Order { ... }
}
```

`codegraph search "private:true"` 找 private helper。

---

## KT.8 Ktor / Spring 路由注解

| ❌ 错 | ✅ 对 |
|---|---|
| `get("/*") { call.respondText("Not found") }` | `route("/orders") { get { ... }; post { ... } }` |
| `embeddedServer` 内联 lambda 分发 | 路由抽到命名函数 |

```kotlin
// Ktor
fun Application.orderRoutes(orderService: OrderService) {
    routing {
        route("/orders") {
            get { call.respond(orderService.listAll()) }
            post {
                val request = call.receive<CreateOrderRequest>()
                call.respond(HttpStatusCode.Created, orderService.place(request))
            }
            route("/{id}") {
                get {
                    val id = call.parameters["id"]!!
                    val order = orderService.findById(id) ?: return@get call.respond(HttpStatusCode.NotFound)
                    call.respond(order)
                }
            }
        }
    }
}

// Spring
@RestController
@RequestMapping("/api/orders")
class OrderController(private val orderService: OrderService) {
    @GetMapping
    suspend fun list(): List<Order> = orderService.listAll()

    @PostMapping
    suspend fun create(@RequestBody request: CreateOrderRequest): Order =
        orderService.place(request)

    @GetMapping("/{id}")
    suspend fun getById(@PathVariable id: String): ResponseEntity<Order> =
        orderService.findById(id)?.let { ResponseEntity.ok(it) }
            ?: ResponseEntity.notFound().build()
}
```

抽到命名函数 → 路由在 named function 内部 → `kind:route` 可达。

---

## KT.9 `sealed interface` 错误类型 + `Result<T>`

| ❌ 错 | ✅ 对 |
|---|---|
| `throw RuntimeException("place failed")` （吞原始错误） | `sealed interface OrderError { data class NotFound(...) : OrderError; ... }` |
| `error("items empty")` 抛通用 Error | `throw OrderError.InvalidItems` |

```kotlin
sealed interface OrderError {
    data class NotFound(val orderId: String) : OrderError
    data class PaymentDeclined(val reason: String) : OrderError
    data object InvalidItems : OrderError
}

class OrderService(
    private val orderRepository: OrderRepository,
    private val paymentService: PaymentService,
) {
    suspend fun place(request: CreateOrderRequest): Result<Order> = runCatching {
        if (request.items.isEmpty()) throw OrderError.InvalidItems
        val total = paymentService.charge(request.amount)
        orderRepository.save(request.toOrder(total = total))
    }
}
```

---

## KT.10 谨慎 `@JvmStatic` / `@JvmField`

| ❌ 错 | ✅ 对 |
|---|---|
| 业务代码普遍 `@JvmStatic` | 默认不写，Java 互操作边界用 |
| `@JvmField var theme: String = "light"` | `val theme: String` + private setter |

`@JvmField` 暴露可变字段，让 agent 误以为是 Java POJO。

---

## 常见问题

**Q: `Nothing` 返回类型？**
A: 标识"永不返回"（如 `error()` / `throw`）；不进 signature 字段。

**Q: Kotlin object 单例？**
A: `object X { ... }` 索引为 `kind:object` 节点；调用 `X.method()` 正常进 `calls` 边。

**Q: `companion object` vs `object`？**
A: companion = 类的静态成员（`Money.parse`）；object = 独立单例（`OrderMetrics.record`）。两者都进 `calls` 边。

**Q: 协程 `Flow` vs `suspend fun`？**
A: 单值用 `suspend fun`；多值 / 冷流用 `Flow<T>`，codegraph 索引为返回类型。
