# Go 特定规则

> 通用规则见 [`CLAUDE.md`](../../../CLAUDE.md)，本文件只列 Go 特有。
> 适用：Go + Gin / Echo / Chi / gRPC / database/sql。

---

## GO.1 大小写决定导出

| ❌ 错 | ✅ 对 |
|---|---|
| `type userService struct { ... }`（实际想导出） | `type UserService struct { ... }` |

Go 用首字母大小写决定可见性。codegraph 通过 `isExported` 标记识别。

```go
// ✅ 公共导出
func FindUser(id string) (*User, error) { ... }
type UserService struct { ... }
const MaxRetries = 3

// ✅ 私有
func validateEmail(email string) bool { ... }
type internalState struct { ... }
```

---

## GO.2 接口靠近使用者

| ❌ 错 | ✅ 对 |
|---|---|
| 接口定义在实现包（紧耦合） | 接口在使用方包内定义 |
| `// implements Xxx` 注释 | 无需标注（隐式实现） |

Go 是隐式接口实现，codegraph 通过方法集匹配。**接口定义靠近使用者**让依赖方向清晰。

```go
// 在 service 包定义接口
package service

type UserRepository interface {
    FindByID(ctx context.Context, id string) (*User, error)
}

type UserService struct {
    repo UserRepository
}

// 在 repository 包实现（不显式 implements）
package repository

type PostgresUserRepository struct { ... }

func (r *PostgresUserRepository) FindByID(ctx context.Context, id string) (*User, error) { ... }
```

---

## GO.3 路由用框架链式方法

| ❌ 错 | ✅ 对 |
|---|---|
| `var routes = map[string]string{...}`<br>`for route, handler := range routes { r.Handle(...) }` | `api.GET("/users/:id", h.Get)` |

```go
func Setup(r *gin.Engine, h *UserHandler) {
    api := r.Group("/api/v1")
    {
        api.GET("/users/:id", h.Get)
        api.POST("/users", h.Create)
        api.PUT("/users/:id", h.Update)
        api.DELETE("/users/:id", h.Delete)
    }
}
```

抽出独立 `Setup` 函数 → 路由在 named function 内部 → `kind:route` 节点可达。

---

## GO.4 错误处理显式

| ❌ 错 | ✅ 对 |
|---|---|
| `user, _ := s.repo.FindByID(id)` （吞错） | 自定义 `NotFoundError` + `fmt.Errorf("...: %w", err)` |
| `panic("not found")` | `return nil, &NotFoundError{...}` |

```go
type NotFoundError struct {
    Resource string
    ID       string
}

func (e *NotFoundError) Error() string {
    return fmt.Sprintf("%s not found: %s", e.Resource, e.ID)
}

func (s *UserService) FindByID(ctx context.Context, id string) (*User, error) {
    user, err := s.repo.FindByID(ctx, id)
    if err != nil {
        return nil, fmt.Errorf("find user %s: %w", id, err)
    }
    if user == nil {
        return nil, &NotFoundError{Resource: "user", ID: id}
    }
    return user, nil
}
```

---

## GO.5 避免全局可变状态

| ❌ 错 | ✅ 对 |
|---|---|
| 模块级 `var cache = map[string]User{}` | `var (instance *Config; once sync.Once)` + `GetConfig()` |
| `init() { db.Connect() }` | `func Init() error { db.Connect() }` |

全局可变状态让数据流不可见。`init()` 副作用 codegraph 不追踪。

---

## GO.6 避免 `interface{}` / `any` 滥用

| ❌ 错 | ✅ 对 |
|---|---|
| `func Map(items []interface{}, fn func(interface{}) interface{}) []interface{}` | `func Map[T, U any](items []T, fn func(T) U) []U`（Go 1.18+） |

`any` 让 `type_of` 边丢失；用泛型保留类型。

---

## GO.7 避免反射

| ❌ 错 | ✅ 对 |
|---|---|
| `v.MethodByName("xxx").Call(...)` | `type Processor interface { Process(...) error }` + 多态 |

完全不可见。

---

## GO.8 goroutine 用命名函数

| ❌ 错 | ✅ 对 |
|---|---|
| `go func() { for { ... } }()` | `go s.processLoop(ctx)` |
| `chan interface{}` | `chan T` / `chan<- T` 显式方向 |

命名函数让 qualified_name 清晰。

```go
func (s *Worker) Start(ctx context.Context) {
    go s.processLoop(ctx)
}

func (s *Worker) processLoop(ctx context.Context) {
    for {
        select {
        case <-ctx.Done(): return
        case msg := <-s.queue: s.handle(msg)
        }
    }
}
```

---

## GO.9 init() 只做注册

| ❌ 错 | ✅ 对 |
|---|---|
| `func init() { db.Connect() }` | `func Init() error { return db.Connect() }` |

`init()` 副作用不追踪；连接、读配置放显式 `Init()`。

---

## GO.10 避免 `go generate` 关键路径

| ❌ 错 | ✅ 对 |
|---|---|
| 业务逻辑写在 `*.gen.go` 模板里 | 模板只生成 boilerplate，逻辑手写 |

生成代码可能在 `.gitignore` / `verify-spec` 排除范围。

---

## 常见问题

**Q: `context.TODO` 算占位吗？**
A: codegraph 不区分 context 来源，但调用方写 TODO 不规范；显式 `context.Background()`。

**Q: gRPC service 方法怎么索引？**
A: `service XxxService { rpc GetUser(...) returns (...); }` 字段会被识别为 `kind:route`（proto 文件识别）。

**Q: 嵌入结构体方法？**
A: `type Svc struct { *Repo }` 提升的方法不进 Svc 的 qualified_name 链；避免依赖嵌入方法。

**Q: 私有方法能搜到吗？**
A: 能，但 `isExported:false`；agent 通常搜公共 API。
