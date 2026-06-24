# Rust 特定规则

> 通用规则见 [`CLAUDE.md`](../../../CLAUDE.md)，本文件只列 Rust 特有。
> 适用：Rust + Cargo workspaces / Tokio / Actix-web / Rocket。

---

## RS.1 类型注解与 `pub` 可见性

| ❌ 错 | ✅ 对 |
|---|---|
| `pub fn parse(raw: &str) -> _` | `pub fn parse(raw: &str) -> Result<Config, ParseError>` |
| `pub struct S { private_field: T }`（私有实际需外部访问） | 字段用 `pub(crate)` / `pub(super)` 明确可见性 |

```rust
pub struct User {
    pub id: String,
    pub email: String,
}

pub trait UserRepository {
    fn find_by_id(&self, user_id: &str) -> Result<Option<User>, RepositoryError>;
}

pub struct UserService<R: UserRepository> {
    repository: R,
}

impl<R: UserRepository> UserService<R> {
    pub fn new(repository: R) -> Self { Self { repository } }

    pub async fn find_by_id(&self, user_id: &str) -> Result<Option<User>, ServiceError> {
        self.repository
            .find_by_id(user_id)
            .await
            .map_err(ServiceError::from)
    }
}
```

---

## RS.2 trait 作为接口

| ❌ 错 | ✅ 对 |
|---|---|
| `pub struct PgRepo { ... }` （无 trait） | `pub trait UserRepository { ... }` + `impl UserRepository for PgRepo` |

```rust
pub trait UserRepository {
    fn find_by_id(&self, user_id: &str) -> Result<Option<User>, RepositoryError>;
    fn save(&self, user: &User) -> Result<User, RepositoryError>;
}

pub struct PostgresUserRepository { pool: PgPool }

impl UserRepository for PostgresUserRepository {
    fn find_by_id(&self, user_id: &str) -> Result<Option<User>, RepositoryError> { ... }
    fn save(&self, user: &User) -> Result<User, RepositoryError> { ... }
}
```

---

## RS.3 错误用 thiserror enum

| ❌ 错 | ✅ 对 |
|---|---|
| `Result<User, Box<dyn std::error::Error>>` | `Result<User, ServiceError>` + `#[derive(Error)]` |
| `panic!("not found")` | `return Err(ServiceError::NotFound(id))` |

```rust
use thiserror::Error;

#[derive(Debug, Error)]
pub enum ServiceError {
    #[error("User not found: {0}")]
    NotFound(String),

    #[error("Validation failed: {0}")]
    Validation(String),

    #[error("Repository error: {0}")]
    Repository(#[from] RepositoryError),
}
```

---

## RS.4 `unsafe` 封装在 safe 抽象内

| ❌ 错 | ✅ 对 |
|---|---|
| 业务代码里直接 `unsafe { ... }` | 独立 `safe_wrapper` 函数封装 unsafe，注释 `// SAFETY:` |

```rust
pub fn safe_wrapper(data: &[u8]) -> Option<&str> {
    unsafe {
        // SAFETY: data 已由调用方验证为 UTF-8
        std::str::from_utf8(data).ok()
    }
}
```

---

## RS.5 业务关键路径不 `unwrap()`

| ❌ 错 | ✅ 对 |
|---|---|
| `let v: Value = serde_json::from_str(raw).unwrap();` | `let v: Value = serde_json::from_str(raw)?;` |
| `.as_str().unwrap()` | `.as_str().ok_or(ParseError::MissingField("x"))?` |

`unwrap` 看不到错误处理；测试代码可以放宽。

---

## RS.6 generic 优于 `Box<dyn Trait>`

| ❌ 错 | ✅ 对 |
|---|---|
| `struct Svc { repo: Box<dyn UserRepository> }` | `struct Svc<R: UserRepository> { repo: R }` |

trait object 丢失具体类型 `implements` 边；generic 保留。

```rust
pub struct UserService<R: UserRepository> { repository: R }

impl<R: UserRepository> UserService<R> {
    pub fn new(repository: R) -> Self { Self { repository } }
}
```

---

## RS.7 workspace 跨 crate 用 crate 名称

| ❌ 错 | ✅ 对 |
|---|---|
| `use ../../core/src/services/user_service::UserService;` | `use crate_name_core::services::UserService;` |

```rust
// crates/api/src/handlers.rs
use crate_name_core::services::UserService;

pub async fn get_user_handler(
    user_service: web::Data<UserService>,
) -> HttpResponse { ... }
```

---

## RS.8 关键代码不用 `macro_rules!`

| ❌ 错 | ✅ 对 |
|---|---|
| `make_service!(UserService, PgRepo);`（业务模板用宏） | 手写 `impl UserService` |

宏展开 codegraph 看不到内部结构。`derive` 宏（生成固定结构）通常 OK。

---

## RS.9 async 返回 `impl Future` 或具体类型

| ❌ 错 | ✅ 对 |
|---|---|
| `async fn f() -> _` | `async fn f() -> Result<T, E>` 或 `fn f() -> impl Future<Output = Result<T, E>>` |

返回类型进 `signature` 字段；`_` 占位 → 索引降级。

---

## RS.10 模块结构清晰

| ❌ 错 | ✅ 对 |
|---|---|
| `mod` 散落在子文件，依赖混乱 | 根 `lib.rs` 显式 `mod` 声明 + `pub use` 重导出 |

```rust
// src/lib.rs
mod user_service;
mod user_repository;

pub use user_service::UserService;
pub use user_repository::{UserRepository, PostgresUserRepository};
```

---

## 常见问题

**Q: `Pin<Box<dyn Future>>` 影响搜索？**
A: 仍识别为 `function` 节点，签名进 FTS；用 `async fn` 让签名更清晰。

**Q: 过程宏生成的代码？**
A: `#[derive(Debug, Clone, Serialize)]` 生成的 trait impl 在源码层可见；自定义过程宏不展开。

**Q: `mod foo;` vs `mod foo {}`？**
A: 等价；外置文件用分号形式让 `filePath` 边清晰。

**Q: `&self` vs `self` vs `mut self`？**
A: codegraph 不区分 `&self` / `&mut self` / `self`（都识别为 method 节点）；签名只取参数类型。
