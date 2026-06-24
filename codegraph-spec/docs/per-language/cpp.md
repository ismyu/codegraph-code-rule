# C / C++ 特定规则

> 通用规则见 [`CLAUDE.md`](../../../CLAUDE.md)，本文件只列 C/C++ 特有。
> 适用：裸 C、嵌入式、C++ STL、Boost、Qt。

---

## C.1 头文件 / 实现分离

| ❌ 错 | ✅ 对 |
|---|---|
| 方法直接在 `.cpp`（无头文件） | `.h` / `.hpp` 声明 + `.cpp` 用 `ClassName::method` 限定实现 |

```cpp
// src/user_service.h
#pragma once
#include "user_repository.h"

class UserService {
public:
    explicit UserService(UserRepository& repository);
    User findById(const std::string& userId);

private:
    UserRepository& repository_;
};

// src/user_service.cpp
#include "user_service.h"

User UserService::findById(const std::string& userId) {
    return repository_.findById(userId);
}
```

---

## C.2 具名命名空间

| ❌ 错 | ✅ 对 |
|---|---|
| 全局 `class UserService { ... }` | `namespace mycompany::orders { class UserService { ... } }` |

`qualified_name` 用 `::` 分隔，对应 C++ 命名空间语法。

```cpp
namespace mycompany::orders {

class UserService {
public:
    static User findById(const std::string& userId);
};

}  // namespace mycompany::orders
```

---

## C.3 避免 `void*` 和 C 风格 cast

| ❌ 错 | ✅ 对 |
|---|---|
| `void process(void* user) { User* u = (User*)user; ... }` | `void process(const User& user) { auto v = static_cast<ValidatedUser>(user); ... }` |

`void*` 让 `type_of` 边完全丢失。

---

## C.4 业务常量用 `constexpr` 不用 `#define`

| ❌ 错 | ✅ 对 |
|---|---|
| `#define MAX_ITEMS 100`<br>`#define IS_VALID(x) ((x) > 0 && ...)` | `constexpr int MAX_ITEMS = 100;`<br>`inline bool isValid(int x) { return x > 0 && x <= MAX_ITEMS; }` |

宏 codegraph 看不到（预处理时展开）；`constexpr` 索引为 `constant` 节点。

---

## C.5 callback 用 `std::function` 不用裸函数指针

| ❌ 错 | ✅ 对 |
|---|---|
| `typedef void (*Callback)(void*);` | `using Handler = std::function<void(const Event&)>;` |

`std::function` 进 `type_of` 边；裸 `void(*)(void*)` 模糊。

```cpp
class EventBus {
public:
    using Handler = std::function<void(const Event&)>;
    void subscribe(const std::string& type, Handler handler) {
        handlers_[type].push_back(std::move(handler));
    }
private:
    std::unordered_map<std::string, std::vector<Handler>> handlers_;
};
```

---

## C.6 业务代码避免复杂模板元编程

| ❌ 错 | ✅ 对 |
|---|---|
| 嵌套 `enable_if` / SFINAE 黑魔法 | `using Result<T> = std::variant<T, Error>;` 类型别名 |

codegraph 能索引模板，但 FTS 噪声大。

```cpp
template <typename T>
using Result = std::variant<T, Error>;

template <typename T>
Result<T> process(T input) {
    if (!validate(input)) return Error{"validation failed"};
    return transform(input);
}
```

---

## C.7 头文件用前向声明

| ❌ 错 | ✅ 对 |
|---|---|
| `.h` 中 `#include "user_repository.h"` | `.h` 中 `class UserRepository;` 前向声明<br>`.cpp` 完整 include |

```cpp
// src/user_service.h
#pragma once
#include <string>
#include <memory>

namespace mycompany::orders {

class UserRepository;  // 前向声明

class UserService {
public:
    explicit UserService(std::shared_ptr<UserRepository> repository);
private:
    std::shared_ptr<UserRepository> repository_;
};

}
```

```cpp
// src/user_service.cpp
#include "user_service.h"
#include "user_repository.h"  // .cpp 中完整包含
```

---

## C.8 用智能指针

| ❌ 错 | ✅ 对 |
|---|---|
| `repository_(new PgRepo())` + `~UserService() { delete repository_; }` | `repository_(std::make_unique<PgRepo>())` |

智能指针类型进 `type_of` 边；裸 `new` / `delete` 模糊。

---

## C.9 `friend` 限定在真正需要时

| ❌ 错 | ✅ 对 |
|---|---|
| `friend class X;`（暴露内部状态） | 工厂 / 单元测试场景使用 |

`friend` 不进入公开 API 关系图，codegraph 看不到。

---

## C.10 C 与 C++ 不混

| ❌ 错 | ✅ 对 |
|---|---|
| `.cpp` 里写 C 风格函数 | `.c` 用 C 编译器 / `.cpp` 用 C++ 编译器 |

codegraph 对 `.c` 和 `.cpp` 用不同的提取器。混用会丢失边。

```cpp
// C++ 调用 C 库时
#ifdef __cplusplus
extern "C" {
#endif

User* user_create(const char* email);
void user_destroy(User* user);

#ifdef __cplusplus
}
#endif
```

---

## 常见问题

**Q: Pimpl 模式影响搜索？**
A: `class Impl;` + `unique_ptr<Impl>` 隐藏实现细节，codegraph 看不到 `Impl` 内部。除非 ABI 稳定性要求，建议直接公开。

**Q: `auto` 影响 signature？**
A: 是。`auto f() { return 42; }` → signature 退化为 `()`（无返回类型）。用 `int f() { return 42; }`。

**Q: `template<auto N>` 非类型模板？**
A: codegraph 索引模板实例化点；类型参数 `<typename T>` 进 signature。

**Q: `#pragma once` vs `#ifndef`？**
A: codegraph 看 `#include` 边；两者等价。

**Q: `constexpr` vs `const`？**
A: `constexpr` 索引为 `constant` 节点；`const` 变量索引为 `variable` 节点（值仍可读）。
