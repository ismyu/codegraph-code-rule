# Java 特定规则

> 通用规则见 [`CLAUDE.md`](../../../CLAUDE.md)，本文件只列 Java 特有。
> 适用：Java + Spring Boot / JPA / Guice。

---

## JAVA.1 public 方法有 JavaDoc

| ❌ 错 | ✅ 对 |
|---|---|
| `public Optional<User> findByEmail(String email) { ... }` | JavaDoc 含 `@param` / `@return` / `@throws` |

JavaDoc 进 `docstring` 字段，FTS 索引。"auth 相关的 service" 等语义搜索依赖它。

```java
/**
 * 用户服务：管理用户生命周期、认证、权限。
 */
@Service
public class UserService {

    private final UserRepository repository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository repository, PasswordEncoder passwordEncoder) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
    }

    /**
     * 通过邮箱查找用户。
     * @param email 用户邮箱
     * @return 找到的用户；不存在返回 Optional.empty()
     * @throws IllegalArgumentException email 为空时
     */
    public Optional<User> findByEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Email must not be empty");
        }
        return repository.findByEmail(email);
    }
}
```

---

## JAVA.2 接口与实现分离

| ❌ 错 | ✅ 对 |
|---|---|
| `@Service public class UserService { ... }` （无接口） | `interface UserService` + `class UserServiceImpl implements UserService` |

显式 `implements` 边让 codegraph 看到契约。

---

## JAVA.3 Spring 路由用 `@*Mapping`

| ❌ 错 | ✅ 对 |
|---|---|
| `@RequestMapping(value = "/orders", method = RequestMethod.GET)` | `@GetMapping("/{orderId}")` |
| 字符串路径手写分发 | 框架识别 |

```java
@RestController
@RequestMapping("/api/v1/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @GetMapping("/{orderId}")
    public ResponseEntity<OrderDTO> getOrder(@PathVariable String orderId) {
        return orderService.findById(orderId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<OrderDTO> createOrder(@RequestBody CreateOrderRequest request) {
        OrderDTO order = orderService.create(request);
        return ResponseEntity.created(URI.create("/api/v1/orders/" + order.getId())).body(order);
    }
}
```

---

## JAVA.4 构造器注入（不用字段注入）

| ❌ 错 | ✅ 对 |
|---|---|
| `@Autowired private UserRepository repository;` | `private final UserRepository repository;` + 构造器 |

构造器参数类型进 `type_of` 边；字段注入是 setter-like 后期绑定。

```java
@Service
public class UserServiceImpl implements UserService {
    private final UserRepository repository;
    private final PasswordEncoder passwordEncoder;

    public UserServiceImpl(UserRepository repository, PasswordEncoder passwordEncoder) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
    }
}
```

Lombok `@RequiredArgsConstructor` 等价。

---

## JAVA.5 避免静态可变状态

| ❌ 错 | ✅ 对 |
|---|---|
| `public static User currentUser;` | `public static final int MAX_ITEMS = 100;` |

`static final` 索引为 `constant` 节点；可变静态完全不可见。

---

## JAVA.6 异常显式声明

| ❌ 错 | ✅ 对 |
|---|---|
| `try { ... } catch (OrderNotFoundException e) { /* 静默 */ }` | 方法签名 `throws OrderNotFoundException`，自定义异常类 |
| `throw new RuntimeException("failed")` | `throw new OrderNotFoundException(orderId)` |

```java
public class OrderService {
    public Order findById(String orderId) throws OrderNotFoundException {
        return repository.findById(orderId)
                .orElseThrow(() -> new OrderNotFoundException(orderId));
    }
}
```

---

## JAVA.7 集合用泛型

| ❌ 错 | ✅ 对 |
|---|---|
| `List users = new ArrayList();` | `List<User> users = new ArrayList<>();` |

泛型擦除 → codegraph 看到原始类型。显式泛型保留类型信息。

---

## JAVA.8 避免反射

| ❌ 错 | ✅ 对 |
|---|---|
| `Class.forName("X").newInstance()` | `@Autowired` / 工厂模式 |
| `method.invoke(obj, args)` | 直接调用 |

完全不可见。

---

## JAVA.9 lambda ≤ 3 行

| ❌ 错 | ✅ 对 |
|---|---|
| `.filter(order -> { /* 5+ 行复杂逻辑 */ })` | `.filter(this::isActive)` + 命名方法 |

codegraph 不为 lambda 创建节点；关键逻辑放命名方法。

```java
List<Order> activeOrders = orders.stream()
    .filter(this::isActive)
    .collect(Collectors.toList());

private boolean isActive(Order order) {
    return order.getStatus() == OrderStatus.ACTIVE;
}
```

---

## JAVA.10 包结构 = 文件夹

| ❌ 错 | ✅ 对 |
|---|---|
| `package com.example;`<br>但文件在 `com/example/orders/` | `package com.example.orders;` + 文件夹一致 |

codegraph 用 `filePath` 作为去重 tie-breaker。包名与文件夹一致 → 搜索准。

---

## 常见问题

**Q: Lombok 影响搜索？**
A: `@Data` / `@Builder` 等注解生成的方法在编译后才存在，codegraph 看到的是源码层；建议关键方法手写或显式 `@Getter` / `@Setter`。

**Q: 内部类 / 嵌套类？**
A: 仍识别为 `kind:class`；qualified_name 用 `OuterClass$InnerClass` 形式。

**Q: 泛型擦除怎么办？**
A: codegraph 看源码类型注解；运行期类型用 `TypeToken` 模式。

**Q: Spring `@Component` / `@Service` / `@Repository` 区别？**
A: codegraph 看的是 `@*Mapping` / `@Bean` 等路由 / 工厂注解；通用 stereotype 注解不改变识别。
