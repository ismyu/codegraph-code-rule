# Swift 特定规则

> 通用规则见 [`CLAUDE.md`](../../../CLAUDE.md)，本文件只列 Swift 特有。
> 适用：Swift 5.9+ + SwiftUI / UIKit / Combine / Vapor。

---

## SW.1 值类型用 `struct`，引用用 `class`

| ❌ 错 | ✅ 对 |
|---|---|
| `class User { var id = ""; var email = "" }` | `struct User: Identifiable, Hashable { let id: String; let email: String }` |
| `var items: [Any] = []`（`Any` 擦除） | `var items: [Order] = []` |

```swift
struct User: Identifiable, Hashable {
    let id: String
    let email: String
    let createdAt: Date
}

final class UserSession {
    private(set) var currentUser: User?
    private let userService: UserService

    init(userService: UserService) { self.userService = userService }
    func loadCurrentUser() async throws -> User { ... }
}
```

---

## SW.2 SwiftUI View 用 `struct`，命名 `*View` 结尾

| ❌ 错 | ✅ 对 |
|---|---|
| `struct OrderList: View { ... }` | `struct OrderListView: View { ... }` |
| `List(orders) { order in HStack { ... } }`（内联子 View） | `List(orders) { order in NavigationLink(value: order) { OrderRowView(order: order) } }` |

`codegraph search "name:*View kind:struct"` 一次拿到所有 UI 组件。

```swift
struct OrderListView: View {
    @State private var orders: [Order] = []
    var body: some View {
        NavigationStack {
            List(orders) { order in
                NavigationLink(value: order) { OrderRowView(order: order) }
            }
            .task { orders = await orderService.listOrders() }
        }
    }
}

struct OrderRowView: View {
    let order: Order
    var body: some View {
        VStack(alignment: .leading) {
            Text(order.id).font(.headline)
            Text(order.formattedTotal).font(.subheadline)
        }
    }
}
```

---

## SW.3 protocol-oriented programming

| ❌ 错 | ✅ 对 |
|---|---|
| `class UserService { func findById(...) }`（class 继承做抽象） | `protocol UserServiceProtocol: Sendable { func findById(...) async throws -> User? }` + `class UserService: UserServiceProtocol` |

业务协议带 `Protocol` 后缀，便于搜索。

```swift
protocol UserServiceProtocol: Sendable {
    func findById(_ userId: String) async throws -> User?
    func save(_ user: User) async throws -> User
}

final class UserService: UserServiceProtocol {
    private let repository: UserRepositoryProtocol
    init(repository: UserRepositoryProtocol) { self.repository = repository }

    func findById(_ userId: String) async throws -> User? {
        try await repository.findById(userId)
    }

    func save(_ user: User) async throws -> User {
        try await repository.save(user)
    }
}
```

---

## SW.4 async/await 不用 completion handler

| ❌ 错 | ✅ 对 |
|---|---|
| `func place(_ req: PlaceOrderRequest, completion: @escaping (Result<Order, Error>) -> Void)` | `func place(_ req: PlaceOrderRequest) async throws -> Order` |
| `DispatchQueue.global().async { DispatchQueue.main.async { ... } }` | `Task { let order = try await orderService.place(req) }` |

```swift
final class OrderService {
    private let repository: UserRepositoryProtocol
    init(repository: UserRepositoryProtocol) { self.repository = repository }

    func place(_ request: PlaceOrderRequest) async throws -> Order {
        let total = try await paymentService.charge(request.amount)
        return try await repository.create(request.toOrder(total: total))
    }
}

Task {
    do {
        let order = try await orderService.place(request)
    } catch { ... }
}
```

---

## SW.5 Optional `?` 不用 IUO `!` / force unwrap

| ❌ 错 | ✅ 对 |
|---|---|
| `var userCache: User!`（IUO） | `var userCache: User?` |
| `let order = orders.first!` | `guard let order = orders.first else { return }; ...` |

```swift
func processOrder(_ order: Order?) {
    guard let order = order else { logger.warning("No order"); return }
    // 安全使用
}
```

`String?` 进 signature，codegraph 识别为 nullable。

---

## SW.6 enum 显式状态 + 关联值

| ❌ 错 | ✅ 对 |
|---|---|
| `struct Order { var status: String }`（任意字符串） | `enum OrderStatus { case draft; case pending; case confirmed(confirmedAt: Date); ... }` |

```swift
enum OrderStatus: Equatable {
    case draft
    case pending
    case confirmed(confirmedAt: Date)
    case shipped(trackingNumber: String)
    case cancelled(reason: String)

    var canCancel: Bool {
        switch self {
        case .draft, .pending: return true
        case .confirmed, .shipped, .cancelled: return false
        }
    }
}
```

`switch self` 编译器穷尽检查 = 自动发现遗漏状态。

---

## SW.7 避免反射和 dynamic 派发

| ❌ 错 | ✅ 对 |
|---|---|
| `NSSelectorFromString("foo")` / `perform(_:)` | 直接方法引用 |
| `NSClassFromString("UserService")` | 静态类型 |
| `setValue(value, forKey: "name")`（KVC） | `Codable` + 静态字段 |

```swift
struct User: Codable {
    let id: String
    let email: String
    let name: String
    enum CodingKeys: String, CodingKey { case id, email, name }
}

let user = try JSONDecoder().decode(User.self, from: data)
```

---

## SW.8 Error 用具体 enum 类型

| ❌ 错 | ✅ 对 |
|---|---|
| `throw NSError(domain: "...", code: 404, userInfo: [...])` | `throw OrderError.notFound(orderId: orderId)` |
| `fatalError("string")` 模拟异常 | `enum OrderError: Error { case notFound(orderId: String); ... }` |

```swift
enum OrderError: Error, LocalizedError {
    case notFound(orderId: String)
    case paymentFailed(reason: String)
    case invalidState(currentStatus: OrderStatus)

    var errorDescription: String? {
        switch self {
        case .notFound(let id): return "Order \(id) not found"
        case .paymentFailed(let reason): return "Payment failed: \(reason)"
        case .invalidState(let status): return "Invalid state: \(status)"
        }
    }
}
```

`codegraph search "kind:enum name:OrderError"` 精准命中。

---

## SW.9 property wrapper 表达领域概念

| ❌ 错 | ✅ 对 |
|---|---|
| `var orderId: String`（裸 String） | `@UserId var orderId: String`（自定义 wrapper） |

```swift
@propertyWrapper
struct UserId {
    var wrappedValue: String
    init(wrappedValue: String) {
        guard !wrappedValue.isEmpty else { fatalError("UserId cannot be empty") }
        self.wrappedValue = wrappedValue
    }
}

struct Order {
    @UserId var orderId: String
    @UserId var userId: String
    var total: Decimal
}
```

`codegraph search "kind:struct name:UserId"` 找到 wrapper。

---

## SW.10 访问控制最小化

| ❌ 错 | ✅ 对 |
|---|---|
| `class OrderService { var repository: XProtocol; func validate(...); func persist(...) }`（全 public） | `public final class OrderService { private let repository: XProtocol; public func place(...); private func validate(...); private func persist(...) }` |

```swift
public final class OrderService {
    private let repository: UserRepositoryProtocol
    private let logger: Logger

    public init(repository: UserRepositoryProtocol, logger: Logger) {
        self.repository = repository
        self.logger = logger
    }

    public func place(_ request: PlaceOrderRequest) async throws -> Order {
        try validate(request)
        let total = try await paymentService.charge(request.amount)
        return try await persist(request.toOrder(total: total))
    }

    private func validate(_ request: PlaceOrderRequest) throws {
        guard !request.items.isEmpty else { throw OrderError.invalidState(currentStatus: .draft) }
    }

    private func persist(_ order: Order) async throws -> Order { ... }
}
```

---

## 常见问题

**Q: `@objc` 暴露 Swift 方法？**
A: codegraph 索引为 Obj-C 风格 + Swift 风格双节点；避免在 Swift-only 项目用。

**Q: `extension` 添加的方法？**
A: `extension User { func foo() }` 的 `foo` 不进 `User::foo` qualified_name；agent 搜 `name:foo` 可能拿到多个结果。

**Q: `Any` vs generic？**
A: `Any` 完全擦除；用 generic `<T>` 保留类型。

**Q: `@MainActor` 影响搜索？**
A: 不影响 `signature`；agent 通过 `actor:MainActor` 过滤。
