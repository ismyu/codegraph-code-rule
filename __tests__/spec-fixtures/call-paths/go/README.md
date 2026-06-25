# call-paths/go — Go 反模式（Gin 路由 + 接口分离）

> 覆盖规则：[`05-call-paths.md §5.4 服务定位器`](../../../codegraph-spec/docs/05-call-paths.md)、[`per-language/go.md §Go.1 接口分离`](../../../codegraph-spec/docs/per-language/go.md)

## 现象

Go 项目的常见反模式：
1. **包级 service locator**（`var Services struct{...}`）切断调用追踪
2. **接口在 handler 内嵌具体类型**（应是"接受接口，返回结构体"）
3. **字符串 error**（`errors.New("...")`）让 codegraph 看不到错误类型
4. **路由分散在 main()**，无 group / 无 module 划分

## 验证方法

```bash
# bad
mkdir -p /tmp/cg-go-bad && cp bad.go /tmp/cg-go-bad/index.go
cd /tmp/cg-go-bad && CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init && codegraph index

# good
mkdir -p /tmp/cg-go-good && cp good.go /tmp/cg-go-good/index.go
cd /tmp/cg-go-good && CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init && codegraph index
```

## 实测结果

| 查询 | bad.go | good.go |
|---|---|---|
| 节点总数 | 14 | 21 |
| 边总数 | 16 | 37 |
| `kind:route` | ❌ 0（路由在 main() 内联） | ✅ 1（`GET /:id`） |
| `OrderHandler.Get` callers | 0 | 1（`GET /:id` route 节点） |
| `kind:interface` | 1（`EmailSender`） | 1（`OrderRepository`） |
| `kind:struct` | 2 | 6 |

## 关键发现

- **Gin 路由在 main() 里内联时不会被识别为 `kind:route`**：必须用 `r.Group()` 提取到独立函数（如 `RegisterRoutes`），codegraph 才能识别
- **自定义 error 类型（`NotFoundError`、`ValidationError`）让 agent 能用 `errors.As` 模式推断处理路径**
- **接口 vs 具体类型分离**：`OrderRepository` interface + `sqlOrderRepo` 私有实现，codegraph 能看到 `OrderService.repo` 的类型关系
- **DI 链 `repo → service → handler` 全程追踪**：3 个 method 节点 + 1 route 节点构成完整调用图

## 规范要点

### 接口分离（小接口原则）

```go
// ❌ 反例：单一胖接口
type UserService interface {
    GetUser(id string) (*User, error)
    UpdateUser(*User) error
    DeleteUser(id string) error
    ListUsers() ([]*User, error)
    // ... 20 个方法
}

// ✅ 正例：按用途拆小接口
type UserReader interface {
    GetUser(id string) (*User, error)
}
type UserWriter interface {
    UpdateUser(*User) error
    DeleteUser(id string) error
}
type UserLister interface {
    ListUsers() ([]*User, error)
}
```

### 自定义 error 类型

```go
// ❌ 反例
if id == "" {
    return nil, errors.New("id required")  // 字符串 error
}

// ✅ 正例
type ValidationError struct{ Field string }
func (e *ValidationError) Error() string { return e.Field + " invalid" }

if id == "" {
    return nil, &ValidationError{Field: "id"}  // 类型化 error
}
```

agent 用 `errors.As` 模式 + codegraph 接口搜索能定位处理函数。

### 路由分组

```go
// ❌ 反例：路由在 main() 内联
func main() {
    r := gin.Default()
    r.GET("/orders/:id", h.Get)
    r.POST("/orders", h.Create)
    r.GET("/users/:id", h.Get)  // 看不到 module 归属
}

// ✅ 正例：分模块
func RegisterOrderRoutes(r *gin.Engine, h *OrderHandler) {
    g := r.Group("/orders")
    {
        g.GET("/:id", h.Get)
        g.POST("", h.Create)
    }
}
```

`RegisterOrderRoutes` 这种命名让 agent 一眼看出 module 归属。

## 验证脚本

```bash
node ../../../codegraph-spec/scripts/verify-spec.mjs src/ --rules=service-locator,error-swallow
# Go 项目里：检测全局 Services、字符串 error
```
