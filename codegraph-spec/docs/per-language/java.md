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

## JAVA.11 方法体 ≤ 50 行

| ❌ 错 | ✅ 对 |
|---|---|
| `randomSampling()` 内联 strata 配置 / 抽样 / 校验 / 落库 / 日志（177 行） | 拆 `buildStrata()` / `drawSamples()` / `validateSamples()` / `persistSamples()` |

**实证**（`myuu-audit-agent/service/impl/AuditProjectCompanyVoucherSamplingServiceImpl.java`）：
| 行数 | 方法 |
|---|---|
| 177 | `randomSampling` (line 210) |
| 178 | `cutoffTestAutoSampling` (line 509) |
| 148 | `getVoucherFillPlan` (line 789) |

**影响**：`codegraph explore randomSampling` body 被截断，agent 看不到完整职责链。

---

## JAVA.12 禁止字段注入

| ❌ 错 | ✅ 对 |
|---|---|
| `@Autowired private TemplateFileNodeMapper mapper;` | `private final TemplateFileNodeMapper mapper;` + 构造器 |
| `@Resource private JdbcTemplate jdbc;` | 同上 |

**实证**：`myuu-audit-agent/service/impl/AuditProjectCompanyWorkPaperSnapshotServiceImpl.java:50,53` 同时用 `@Resource` + `@Autowired`，违反 JAVA.4（已有规则但被 `@Autowired` 字段写法绕过）。

**影响**：构造器参数进 `type_of` 边；字段注入是 setter-like 后期绑定，依赖图断裂。

---

## JAVA.13 `*Utils.java` / `*Util.java` / `*Helper.java` 是反模式

| ❌ 错 | ✅ 对 |
|---|---|
| `utils/ServiceCrudUtils.java`（含业务 CRUD 操作） | `service/impl/AccountServiceImpl.java` 内私有方法 |
| `utils/DataConvertUtils.java`（混杂多种领域转换） | `accounts/AccountConverter.java` `reconciliation/ReconciliationConverter.java` |

**实证**（`myuu-audit-agent/utils/`）：
| 方法数 | 类 | 文件 |
|---|---|---|
| 15 | `MyFileUtils` | MyFileUtils.java |
| 5 | `DataConvertUtils` | DataConvertUtils.java |
| 2 | `ServiceCrudUtils`（含业务 CRUD） | ServiceCrudUtils.java |

**按业务域拆分**：`accounts/` `audit/` `reconciliation/` `excel/` `auth/` — 每个域内 Converter/Validator/Loader。

**与 A8 关系**：A8 通用规则（utils.ts 等）；JAVA.13 是 Java 命名风格的具体化。

---

## JAVA.14 禁止 `throw new RuntimeException`

| ❌ 错 | ✅ 对 |
|---|---|
| `throw new RuntimeException("非法的目录路径：路径为空")` | `throw new IllegalPathException(path, "empty")` |
| `throw new RuntimeException("SHA-256 计算失败", e)` | `throw new CryptoException("SHA-256 failed", e)` |

**实证**：
- `myuu-audit-agent/service/impl/AuditProjectCompanyWorkPaperSnapshotServiceImpl.java:208,214,234,237,246,252,274,277` — 8 处路径校验都抛 RuntimeException
- `myuu-audit-agent/auth/security/RefreshTokenService.java:157`
- `myuu-audit-agent/utils/excelUtils/EasyExcelUtils.java:93`

**影响**：codegraph 看不到具体异常类节点（`IllegalPathException` vs `CryptoException`），错误处理路径扁平化，agent 无法针对性 catch。

---

## JAVA.15 `catch + log.*` 是吞错

| ❌ 错 | ✅ 对 |
|---|---|
| `} catch (Exception e) { log.debug("XSSF属性读取失败，使用默认值: {}", e.getMessage()); }` | `} catch (SpecificException e) { throw new ConversionException(styleKey, e); }` 或重新抛出 |

**实证**：`myuu-audit-agent/univer/convert/sax/SaxStyleConverter.java` 多处单行 log-only catch（行 64 / 232 / 267 / 313 / 340 / 348）。

**判定启发式**：单行 catch 且体仅含 `log.*(...)`（无 throw / rethrow / 业务处理）= 吞错。多行 catch（catch 闭合 `}` 在一行、log.* 在下一行）同样检测。

**影响**：error 路径在 call graph 消失，看不到异常类节点 → agent 排查问题时只能看到 "log 信息"，无法定位根因。

---

## JAVA.16 类体 ≤ 500 行（巨型类）

| ❌ 错 | ✅ 对 |
|---|---|
| `AuditProjectCompanyVoucherSamplingServiceImpl.java` 988 行（含 6+ 个巨型方法） | 按职责拆 `VoucherSamplingService` + `CutoffTestService` + `FillPlanService` |

**实证**（`myuu-audit-agent/service/impl/`）：
| 行数 | 类 |
|---|---|
| 988 | AuditProjectCompanyVoucherSamplingServiceImpl |
| 697 | AuditProjectCompanyServiceImpl |
| 671 | AgingAnalysisServiceImpl |
| 666 | AuditProjectCompanyWorkPaperSnapshotServiceImpl |
| 655 | AccountVoucherTableServiceImpl |
| 565 | AuditProjectCompanySubjectDetailServiceImpl |
| 543 | MinioFileServiceImpl |
| 538 | ReconciliationServiceImpl |
| 501 | AccountSubjectTableServiceImpl |

**影响**：`codegraph explore node AuditProjectCompanyVoucherSamplingServiceImpl` body 被截断，agent 看不到完整职责链；多个巨型方法嵌套 → 进一步放大 §JAVA.11 问题。

**与 JAVA.11 关系**：F.1 (≤ 50 行/方法) + JAVA.16 (≤ 500 行/类) 双层约束。**先类后方法** — 巨型类几乎必然含巨型方法。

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

**Q: 已有 `*Utils.java` 如何渐进重构？**
A: 1) 加 `@Deprecated` + Javadoc 指向新位置；2) 新代码走 domain-specific 路径；3) 每季度审计 `grep -r '\*Utils\.java' src/` 削减存量。

**Q: 巨型类（> 500 行）怎么拆？**
A: 按职责聚类方法 → 提独立 Service / Manager / Helper。如 `SamplingServiceImpl` 含 5 步骤，可拆 `SamplingQueryService` + `SamplingDrawService` + `SamplingPersistService`。
