# 00 - 能力矩阵（Capability Matrix）

> **权威性声明**：本文档基于 `codegraph-main@1.1.0` 源码（`src/types.ts`、`src/extraction/`、`src/resolution/`、`src/mcp/tools.ts`、`src/db/schema.sql`）。
> 通用规则见 [`CLAUDE.md`](../../CLAUDE.md)。

---

## C.1 NodeKind（22 种节点）

| 节点 | 含义 | 典型识别 |
|---|---|---|
| `file` | 文件 | 每个被索引文件 1 个 |
| `module` / `namespace` | 模块 / 命名空间 | `namespace X {}` |
| `class` | 类 | `class X {}` |
| `struct` | 结构体 | Rust / Swift / C `struct` |
| `interface` | 接口 | TS / Go / Java `interface` |
| `trait` | 特质 | Rust / Scala / PHP `trait` |
| `protocol` | 协议 | Swift / Objective-C `protocol` |
| `function` | 顶层函数 | 不在 class 内的 `function foo() {}` |
| `method` | 类方法 | class 内的 function（TS：值是 callable 时） |
| `property` | 属性 | TS class 字段（非 callable）/ C# property |
| `field` | 字段 | Java / C# `field_declaration` |
| `variable` | 顶层变量 | `let x` / `const x`（顶层） |
| `constant` | 常量 | TS/JS 顶层 `const` |
| `enum` / `enum_member` | 枚举 + 成员 | `enum X { A, B, C }` |
| `type_alias` | 类型别名 | `type X = ...` |
| `parameter` | 参数 | 函数 / 方法形参（部分语言） |
| `import` / `export` | 导入 / 导出语句 | `import X from 'y'` |
| `route` | 路由 | Express / Spring / Laravel 等 |
| `component` | 组件 | Vue / Svelte / Astro / Razor |

### 现象 → 应对

| 现象 | 应对 |
|---|---|
| TS class 字段 `onClick = throttle(() => {...})` 识别为 method | OK 行为，无需应对 |
| TS class 字段 `static defaults = { foo: 1 }` 识别为 property（值非 callable） | OK 行为 |
| C++ 中 `struct` / `enum` / `interface` 都用同一 AST 节点 | codegraph 二次分类；无需应对 |
| 字段 vs 方法混淆 | 见 `per-language/typescript.md` |

---

## C.2 EdgeKind（12 种边）

| 边 | 含义 | 典型规则 |
|---|---|---|
| `contains` | 父子包含 | file → class, class → method, enum → enum_member |
| `calls` | 调用 | `A()` → `B()` |
| `imports` / `exports` | 导入 / 导出 | file A → file B |
| `extends` / `implements` | 继承 / 实现 | `class A extends B` / `implements I` |
| `references` | 通用引用 | 类型使用、变量使用 |
| `type_of` | 类型 | variable / parameter 的类型 |
| `returns` | 返回 | function 返回类型 |
| `instantiates` | 实例化 | `new Foo()` |
| `overrides` | 重写 | 子类方法覆盖父类 |
| `decorates` | 装饰 | `@decorator` 应用 |

### 合成边（`provenance='heuristic'`）

codegraph 在 AST 之外合成边覆盖动态分发场景。**这些边让 agent 跨过反射边界**。

| 合成边 | 触发器 |
|---|---|
| `callback` 边 | `EventEmitter.on('event', fn)` / `register(handler)` |
| `react-render` 边 | `setState` → `render` |
| `jsx-render` 边 | `<MyComponent />` → `MyComponent` |
| `django-orm` 边 | QuerySet 方法 → SQL 生成 |
| 框架路由 | `@GetMapping` / `app.get` / `r.GET` / `<Route>` |

### 现象 → 应对

| 现象 | 应对 |
|---|---|
| 配置中心注册的 callback | codegraph **追踪不到**；用 framework 识别形式（见 `05-call-paths.md` CP.5） |
| 运行时反射调用方法 | codegraph **追踪不到**；用 `as keyof T` 字面量 + 显式 if/switch |
| 字符串拼接构造的函数名 | 完全不可见；改用 import 引用 |

---

## C.3 qualified_name 规则

```
qualified_name = <ancestor1>::<ancestor2>::...::<symbol_name>
```

- 文件路径**不包含**在 qualified_name（存于 `filePath` 字段）
- `::` 分隔层级（即使语言原生用 `.` 或 `/`）
- 嵌套结构（class → method → nested_func）全部展开

```typescript
// src/services/OrderService.ts
export class OrderService {
  static createOrder() {              // OrderService::createOrder
    function validate() { ... }       // OrderService::createOrder::validate
  }
}
```

### 现象 → 应对

| 现象 | 应对 |
|---|---|
| 同名方法跨多个 class | 各自 `qualified_name` = `<Class>::delete`，靠 filePath 区分 |
| 顶层函数同名 | 区分靠 filePath |
| 同文件多个 overload | 都索引为 `foo`（`function foo(int)` / `function foo(string)`） |

→ 见 `01-naming-conventions.md` N.2

---

## C.4 搜索 query 语法

### 字段过滤前缀（OR 关系）

```
kind:function        # NodeKind 过滤
lang:python          # Language 过滤（alias language:）
path:src/api         # file_path 子串
name:auth            # name 子串
```

### 自由文本（走 FTS5）

FTS5 索引字段：`name` / `qualified_name` / `docstring` / `signature`。

```
"auth handler"       # 任意词命中，按相关性排序
"Foo::bar"           # 完整 qualified_name 也能命中
```

### explore 输入 token 解析

- `Class::method` / `Class.method` → 优先按 qualified 解析
- 单 token（≥3 字符，`[A-Za-z_$][\w$]*`）→ 按 name 解析
- 多个 token → 触发 **flow path finding**

```javascript
const FILE_EXT = /\.(?:java|kt|kts|ts|tsx|js|jsx|mjs|cjs|cs|py|go|rb|php|swift|rs|cpp|cc|cxx|c|h|hpp|scala|lua|dart|vue|svelte|astro)$/i;
// Class.method 保留合法 token
// Create.cs → Create
```

→ 见 `05-call-paths.md` 关于「命名 token 友好性」

---

## C.5 同文件优先 + 同语言家族门控

### 同文件优先

引用解析时，**同文件同名符号优先级最高**。

### 同语言家族（`LANGUAGE_FAMILY`）

```typescript
const LANGUAGE_FAMILY = {
  java: 'jvm', kotlin: 'jvm', scala: 'jvm',
  swift: 'apple', objc: 'apple',
  typescript: 'web', tsx: 'web', javascript: 'web', jsx: 'web',
  c: 'c', cpp: 'c',
  csharp: 'dotnet', razor: 'dotnet',
};
```

**同家族内**同名类型互通（Kotlin `Foo.BAR` 可命名 Java `Foo`）；**跨家族**严格门控（TS `import React` 不会映射到 Swift `import React`）。

### 现象 → 应对

| 现象 | 应对 |
|---|---|
| TS `class Request` 与 Swift `class Request` 跨家族冲突 | 命名上领域限定（`AppleWebClient` / `AppleAppClient`），见 `02-module-organization.md` M.2 |
| 跨文件同名被 FTS 误召回 | 命名空间完整（`UserService::delete` 而非 `delete`），见 `01-naming-conventions.md` N.1 |

---

## C.6 函数引用解析（function_ref）

`#756` 引入：**函数名作为值**（callback、函数指针、注册回调）。

| 规则 | 行为 |
|---|---|
| bare identifier（裸标识符） | TS/JS/Python/C++/PHP 中只匹配 `function`（**不是** method） |
| 同文件优先 | 同文件同名函数胜出 |
| 唯一性优先 | 跨文件只解析**唯一**匹配；多个候选 → **放弃**（避免错连） |
| `this.m()` | 只走 class-scoped resolver |
| `&Cls::m` | 显式成员指针（唯一或放弃） |
| Swift `action: handleTap` | 隐式 self（仅当 handleTap 是 enclosing type 的成员） |

### 现象 → 应对

| 现象 | 应对 |
|---|---|
| `eventBus.on('login', handleLogin)` 静态可见但 'login' 路由不可见 | 用 framework 识别模式，见 `05-call-paths.md` CP.5 |
| `handlers['login']()` 完全不可见 | 改用 `handlers.login()` 静态属性 |
| `getattr(obj, name)()` 不可见 | 直接属性访问 |

→ 见 `05-call-paths.md` CP.1 / CP.3

---

## C.7 支持的语言

| 语言 | tree-sitter | 特殊提取器 | 框架识别 |
|---|---|---|---|
| TypeScript / TSX | ✅ | `typescript.ts` | React / SvelteKit / Vue / Nuxt |
| JavaScript / JSX | ✅ | `typescript.ts`（共用） | Express / React Router |
| Python | ✅ | `python.ts` | Django / Flask / FastAPI |
| Go | ✅ | `go.ts` | Gin / Axum / GoFrame |
| Rust | ✅ | `rust.ts` | — |
| Java | ✅ | `java.ts` | Spring |
| C / C++ | ✅ | `c-cpp.ts` | — |
| C# | ✅ | `csharp.ts` | ASP.NET |
| Razor | — | `razor-extractor.ts` | Blazor |
| PHP | ✅ | `php.ts` | Laravel |
| Ruby | ✅ | `ruby.ts` | Rails |
| Swift | ✅ | `swift.ts` | Vapor |
| Kotlin | ✅ | `kotlin.ts` | — |
| Dart | ✅ | `dart.ts` | — |
| Svelte | — | `svelte-extractor.ts` | SvelteKit |
| Vue | — | `vue-extractor.ts` | Nuxt |
| Astro | — | `astro-extractor.ts` | — |
| Liquid | — | `liquid-extractor.ts` | Shopify |
| Pascal / Scala / Lua / Luau / Objective-C / R | ✅ | 各语言提取器 | — |
| MyBatis | — | `mybatis-extractor.ts` | — |
| Delphi DFM | — | `dfm-extractor.ts` | — |
| YAML / Twig / XML / Properties | — | 文件级 only | — |

**文件级 only 语言**只生成 `file` 节点，**不识别内部结构**。通过 framework 模式（如 Spring YAML 配置）建立引用边。

---

## C.8 框架合成路由

| Framework | 识别模式 |
|---|---|
| Express | `app.get/post/...`、router middleware |
| Spring | `@GetMapping` / `@PostMapping` |
| Laravel | `Route::get/post/...` |
| Rails | `resources :users`、`get '/x', to: 'y#z'` |
| Django | `urlpatterns`、`@login_required` |
| Flask | `@app.route` |
| FastAPI | `@app.get/post/...` |
| Gin | `r.GET/POST/...` |
| ASP.NET | `[HttpGet]` / `[Route]` |
| React Router | `<Route path="/x">` |
| SvelteKit | `+page.svelte` / `+server.ts` |

→ 各语言路由示例见 `05-call-paths.md` CP.5

---

## C.9 限制与盲区

### 完全不可见

- **注释代码** — 注释里写的代码不提取
- **字符串字面量** — "调用 `doSomething()`"（除非 framework 模式）
- **运行时类型** — 动态 import / 动态 require / 计算路径
- **元编程** — 宏（`#define`）、模板元编程、装饰器工厂
- **CSS-in-JS 表达式** — styled-components 模板字符串内的逻辑
- **计算属性访问** — `obj[propName]` / `getattr(obj, name)`
- **字符串 callback 解析** — `handlers[name]()` / `eval(name)`

### 部分可见（依赖实现）

- **回调注册** — `eventBus.on('x', handler)` 静态可见但目标 'x' 不可见
- **反射调用** — `Method method = cls.getMethod("foo")` — 方法名是字面量时才解析
- **类型擦除** — Java 泛型擦除后类型推断有限
- **条件导出** — `if (DEBUG) export const x = ...` 仅静态值已知时正确

### 受命名歧义影响

- **跨文件同名** — FTS 按相关性排序，agent 可能拿到错误版本
- **同文件多个 overload** — `function foo(int)` / `function foo(string)` 都索引为 `foo`
- **参数化类型** — `Container<Foo>` 中 `Foo` 引用在某些语言被规范化

---

## C.10 性能特征（explore 预算）

### 调用预算

| 文件数 | 建议 explore 调用 |
|---|---|
| <500 | 1 |
| <5000 | 2 |
| <15000 | 3 |
| <25000 | 4 |
| ≥25000 | 5 |

### 输出预算

| 文件数 | 单调用字符数 | 单文件字符数 |
|---|---|---|
| <500 | 18K | 3800 |
| 500–5000 | 28K | 6500 |
| 5000–15000 | 35K | 7000 |
| ≥15000 | 38K | 7000 |

**不变量**：更大 tier 的 `maxCharsPerFile` ≥ 更小 tier。

→ 巨型函数影响见 `03-function-shape.md` F.1

---

## C.11 MCP 工具清单

| 工具 | 用途 | 默认开启 |
|---|---|---|
| `codegraph_explore` | 综合探索（自然语言 / bag of symbols） | ✅ |
| `codegraph_context` | 入口点 + 相关符号 + 关键代码 | ✅ |
| `codegraph_trace` | 端到端调用链 | ✅ |
| `codegraph_node` | 单 symbol 详情 | ❌ |
| `codegraph_search` | 快速 symbol 名称搜索 | ❌ |
| `codegraph_callers` | 谁调用此 symbol | ❌ |
| `codegraph_callees` | 此 symbol 调用了谁 | ❌ |
| `codegraph_impact` | 修改此 symbol 的影响半径 | ❌ |
| `codegraph_files` | 目录文件树 | ❌ |
| `codegraph_status` | 索引健康 | ❌ |

> **关键**：agent 真正能可靠调用的工具是 `codegraph_explore` / `codegraph_context` / `codegraph_trace`。其他工具在 `CODEGRAPH_MCP_TOOLS` 中开启才暴露给 agent。

---

## C.12 版本与变更

| codegraph 版本 | 主要能力变化 |
|---|---|
| 1.1.0 | baseline（本文档基线） |

---

## 常见问题

**Q：enum 比 type union 强在哪里？**
A: `enum X` 生成 `enum` 节点 + `enum_member` 节点，FTS 命中率更高（`Status.Pending` 精准命中 `enum_member`）；`type X = 'a' | 'b'` 只生成 `type_alias` 节点，模糊匹配。详见 `04-type-system.md` T.6。

**Q：方法名相同 + 类的 type_of 边缺失时，codegraph 怎么办？**
A: 走 `name-matcher.ts` 的 conformance fallback（`src/resolution/name-matcher.ts:442-484`）。鸭式类型无法被静态分析。详见 `04-type-system.md` T.3。

**Q：中文标识符能用吗？**
A: 不建议。codegraph 的 token 解析正则（`src/mcp/tools.ts:2386`）要求 `[A-Za-z_$][\w$]*`，中文不进 token，搜索失效。

**Q：单字母参数 `i` / `j` / `a` 能不能用？**
A: 能用但召回噪声大（`name:i` 命中所有循环变量）。`signature` 进 FTS，公开 API 用语义名更好。详见 `01-naming-conventions.md` N.5。

**Q：ORM 内部反射（Sequelize、TypeORM、Hibernate）影响搜索吗？**
A: 不影响业务代码。ORM 是库代码，业务代码用显式 API（`repo.find({ where: { id } })`），codegraph 能追踪。

**Q：DI 容器（NestJS、Spring）影响吗？**
A: 不影响。DI 容器运行时解析依赖，但 `extends` / `implements` / `type_of` 边仍由代码定义。

**Q：React Hook 影响吗？**
A: 不影响。`useState` / `useEffect` 由 React 库识别为合成边（`react-render`），`setState` → `render` 可追踪。

**Q：Generator / async iterator 影响吗？**
A: 不影响 call-path。识别为 `function` 节点，`yield` / `next()` 都进 `calls` 边。

**Q：什么是「巨型函数」？**
A: 经验值：>50 行影响 explore 输出预算；>100 行必须拆分；>200 行基本无法被 codegraph 完整呈现。详见 `03-function-shape.md` F.1。

**Q：FTS5 的 prefix 查询支持多长前缀？**
A: 标准 FTS5 支持 `auth*` 匹配 `authenticate` / `authorize` / `authMiddleware`。短前缀歧义大，长命名歧义小。
