# C# 特定规则

> 通用规则见 [`CLAUDE.md`](../../../CLAUDE.md)，本文件只列 C# 特有。
> 适用：C# 10+ / ASP.NET Core / Blazor / EF Core / MAUI。

---

## CS.1 file-scoped namespace + primary constructor

| ❌ 错 | ✅ 对 |
|---|---|
| `namespace Foo { class UserService { ... } }`（块级） | `namespace UserServiceApp.Services;` + primary constructor |

file-scoped 让 `qualified_name` 路径缩短；primary constructor 的参数自动成为可捕获对象。

```csharp
namespace UserServiceApp.Services;

public class UserService(IUserRepository repository, ILogger<UserService> logger)
{
    public async Task<User?> FindByIdAsync(string userId, CancellationToken ct = default)
    {
        logger.LogInformation("Finding user {UserId}", userId);
        return await repository.FindByIdAsync(userId, ct);
    }
}
```

---

## CS.2 构造器注入不用服务定位器

| ❌ 错 | ✅ 对 |
|---|---|
| `var svc = HttpContext.RequestServices.GetRequiredService<ISvc>();` | 构造器参数注入 |

服务定位器切断调用追踪，codegraph 看不到依赖。

```csharp
public class OrderService(
    IOrderRepository orderRepo,
    IPaymentService paymentService,
    ILogger<OrderService> logger)
{
    public async Task<Order> PlaceAsync(PlaceOrderRequest request, CancellationToken ct)
    {
        logger.LogInformation("Placing order for user {UserId}", request.UserId);
        var total = await paymentService.ChargeAsync(request.Amount, ct);
        return await orderRepo.SaveAsync(request.ToOrder(total), ct);
    }
}
```

---

## CS.3 路由用 ASP.NET Core 路由属性

| ❌ 错 | ✅ 对 |
|---|---|
| `app.UseEndpoints(e => e.MapGet("/api/orders/{id}", ...))` | `[HttpGet("{id}")]` / `[HttpPost]` 标注 |

```csharp
[ApiController]
[Route("api/orders")]
public class OrdersController(IOrderService orderService) : ControllerBase
{
    [HttpGet("{id}")]
    public async Task<ActionResult<OrderDto>> GetById(string id, CancellationToken ct)
    {
        var order = await orderService.FindByIdAsync(id, ct);
        return order is null ? NotFound() : Ok(order);
    }

    [HttpPost]
    public async Task<ActionResult<OrderDto>> Create(
        [FromBody] CreateOrderRequest request,
        CancellationToken ct)
    {
        var order = await orderService.PlaceAsync(request, ct);
        return CreatedAtAction(nameof(GetById), new { id = order.Id }, order);
    }
}
```

---

## CS.4 async 方法以 `Async` 结尾

| ❌ 错 | ✅ 对 |
|---|---|
| `public async Task<User?> FindUser(string id)` | `public async Task<User?> FindUserAsync(string id, CancellationToken ct)` |
| `FindByIdAsync(id).Result`（阻塞） | `await FindByIdAsync(id, ct)` |

`codegraph search "name:*Async"` 一次拿到所有 async API。

---

## CS.5 EF Core 实体用 `record class`

| ❌ 错 | ✅ 对 |
|---|---|
| `class User { public int Id { get; set; } ... }`（含业务方法） | `record class User(int Id, string Email, DateTimeOffset CreatedAt);` |

```csharp
public record class User(int Id, string Email, DateTimeOffset CreatedAt);

public record class Order(
    int Id,
    int UserId,
    User User,
    ICollection<OrderItem> Items);

public class OrderService(IOrderRepository repo) : IOrderService
{
    public async Task<Order?> FindByIdAsync(int orderId, CancellationToken ct)
        => await repo.Orders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);
}
```

---

## CS.6 启用 nullable reference types

| ❌ 错 | ✅ 对 |
|---|---|
| `public async Task<User> FindByIdAsync(string id)` | `public async Task<User?> FindByIdAsync(string id)` |
| `return _cache.GetValue("user")!;`（压制 `?`） | 显式 `_cache.GetValueOrDefault("user")` + 业务判空 |

`<Nullable>enable</Nullable>` 让 `?` 后缀进 `signature`，FTS 搜"返回 User 或 null"准。

---

## CS.7 避免反射和 `dynamic`

| ❌ 错 | ✅ 对 |
|---|---|
| `Type.GetMethod("Foo").Invoke(...)` | `JsonSerializer.Serialize(user, Options)` + source generator |
| `dynamic x = _cache[key];` | 强类型 / generics |

```csharp
[JsonSerializable(typeof(User))]
[JsonSerializable(typeof(Order))]
public partial class AppJsonContext : JsonSerializerContext { }

public class UserService
{
    private static readonly JsonSerializerOptions Options =
        new(JsonSerializerDefaults.Web) { TypeInfoResolver = AppJsonContext.Default };

    public string SerializeUser(User user) => JsonSerializer.Serialize(user, Options);
}
```

---

## CS.8 自定义异常类

| ❌ 错 | ✅ 对 |
|---|---|
| `throw new Exception("user not found");` | `throw new UserNotFoundException(userId);` |
| `throw new Exception();` | 业务异常 `UserNotFoundException` / `ValidationException` |

```csharp
public class UserNotFoundException(string userId) : Exception($"User {userId} not found")
{
    public string UserId { get; } = userId;
}
```

`codegraph search "extends:Exception"` 一次拿到所有自定义异常。

---

## CS.9 结构化日志（`ILogger<T>` + 模板）

| ❌ 错 | ✅ 对 |
|---|---|
| `Console.WriteLine($"Placing order for user {req.UserId}");` | `logger.LogInformation("Placing order for user {UserId}", req.UserId);` |
| `Debug.WriteLine(...)` | 模板 + 占位符 |

`codegraph search "name:LogInformation"` 一次拿到所有结构化日志点。

---

## CS.10 `sealed` + `init` 表达不可变

| ❌ 错 | ✅ 对 |
|---|---|
| `class AppSettings { public string DbConn { get; set; } }` | `sealed record AppSettings { public required string DbConn { get; init; } }` |

```csharp
public sealed record AppSettings
{
    public required string DatabaseConnectionString { get; init; }
    public required int MaxRetries { get; init; } = 3;
    public required TimeSpan RequestTimeout { get; init; } = TimeSpan.FromSeconds(30);
}
```

`sealed` + `init` 让 codegraph 识别为 value-like，公开 setter 模糊语义。

---

## 常见问题

**Q: 内部类 / 嵌套类？**
A: 仍识别为 `kind:class`；qualified_name = `OuterClass.InnerClass`。

**Q: 泛型方法？**
A: 进 signature：`Task<T> FindAsync<T>(...)` 完整可搜。

**Q: `IQueryable<T>` 影响搜索？**
A: 不影响；codegraph 看的是类型注解。

**Q: `[HttpGet]` 路由参数怎么索引？**
A: `kind:route`，path = 模板字符串（如 `api/orders/{id}`）。
