# 06 - 反模式速查

> 每条反模式用「错 → 对 + 影响」对照，agent 一眼能扫读。
> 清单见 [`CLAUDE.md`](../../../CLAUDE.md)；实证见 [`CHANGELOG.md`](CHANGELOG.md)。

---

## A1 匿名导出

| ❌ 错 | ✅ 对 |
|---|---|
| `export default { createUser: ..., updateUser: ... }` | `export class UserService { create() {} update() {} }` |
| `export default class { ... }` | `export class Foo { ... }` |
| `export default function (req) { ... }` | `export function handle(req) { ... }` |

**影响**：`codegraph query "createUser"` → No results found（12 handler 全消失）

---

## A2 `module.exports = { ... }`

| ❌ CJS 聚合 | ✅ ESM 具名 |
|---|---|
| `module.exports = { find, save, del }` | `export function find() {}`<br>`export function save() {}`<br>`export function del() {}` |

**影响**：同 A1（聚合对象索引不到具名成员）

---

## A3 服务定位器

| ❌ 全局对象 | ✅ 构造器注入 |
|---|---|
| `Services.db.query(...)` | `this.repo.find(...)` |
| `import { db } from '../db'` | `constructor(private db: Database) {}` |

**影响**：`codegraph_callees createUser` → No callees found（call graph 全部断裂）

---

## A4 字符串 callback / 动态分发

| ❌ 字符串 | ✅ 函数引用 |
|---|---|
| `setTimeout('handle', 1000)` | `setTimeout(handle, 1000)` |
| `obj[propName]()` | `switch (propName) { case 'x': return this.x() }` |
| `require(\`./${name}\`)` | `import { x } from './x'`（显式映射表） |
| `eval(code)` | 重写为静态调用 |

**影响**：`codegraph_callees main` → 空（callees 完全断裂）

---

## A5 `as any` / `@ts-ignore`

| ❌ 任意逃逸 | ✅ 显式类型 |
|---|---|
| `function parse(raw: any): Config` | `function parse(raw: string): Config` |
| `value as any` | `value as Config`（具体类型） |
| `// @ts-ignore` | 修类型，不逃逸 |

**影响**：signature 降级为 `(x: any): any`，agent 看不到参数和返回类型

---

## A6 巨型函数（> 50 行）

| ❌ 250 行混合 | ✅ 拆分命名函数 |
|---|---|
| `process()` 内联 validation / pricing / persist / notify | `process()` 调用 `this.validate()` / `this.price()` / `this.persist()` / `this.notify()` |

**影响**：`codegraph_node processOrder` 返回的 body 被截断，agent 看不全职责

> **Java 版**：方法签名 `private/public ... methodName(...)` 同样适用。实证 `myuu-audit-agent` 中 `randomSampling()` 177 行（A6 阈值 50 行）。详见 [java.md §JAVA.11](per-language/java.md#java11方法体--50-行)。

---

## A7 错误吞掉

| ❌ 空 catch | ✅ 类型化 error |
|---|---|
| `catch (e) { return null }` | `catch (e) { throw new NotFoundError(id) }` |
| `throw new Error('failed')` | `throw new ValidationError(field)` |

**影响**：error 处理路径在 call graph 里消失，agent 看不到 `NotFoundError` 类节点

> **Java 版**：
> - 单行 `} catch (Exception e) { log.debug(...); }` 是 Spring 项目吞错高频模式 → 错误传播在 call graph 消失
> - `throw new RuntimeException(msg)` 替代自定义异常类 → codegraph 看不到 `IllegalPathException` 等业务异常节点
>
> 详见 [java.md §JAVA.6/§JAVA.14/§JAVA.15](per-language/java.md)。

---

## A8 utils 桶

| ❌ 通用桶 | ✅ 按 domain 拆 |
|---|---|
| `src/utils.ts`（混杂 User/Order/Payment） | `src/users/UserService.ts`<br>`src/orders/OrderService.ts`<br>`src/payments/PaymentService.ts` |
| `src/helpers/` | `src/_internal/`（私有，不导出） |

**影响**：函数缺失 domain context，agent 搜 `getUserById` 不知道是 user domain

> **Java 版**：文件名后缀 `*Utils.java` / `*Util.java` / `*Helper.java` 同样违反（实证 `myuu-audit-agent/utils/` 12 个工具类）。Spring 项目按业务域拆 `accounts/` `audit/` `reconciliation/`。详见 [java.md §JAVA.13](per-language/java.md#java13utilsjava--utiljava--helperjava-是反模式)。

---

## A9 循环 import

| ❌ 双向依赖 | ✅ 单向 DAG |
|---|---|
| `a.ts` import `b.ts`<br>`b.ts` import `a.ts` | 提取共享类型到 `types.ts`<br>或 mediator 模式 |

**影响**：`codegraph_callees` 丢失节点（被求值顺序打断）

---

## A10 鸭子类型

| ❌ 无 implements | ✅ 显式 implements |
|---|---|
| `class PgUserRepo { find() {} save() {} }` | `class PgUserRepo implements UserRepo { find() {} save() {} }` |

**影响**：缺 `implements` 边，agent 不知道 class 实现了哪个 interface

---

## A11 路由识别

| ❌ 字符串路由表 | ✅ 框架识别 |
|---|---|
| `app.post(path, (req) => this[routes[path]](req))` | `app.post('/orders', createOrder)` |
| Express: 内联 `if (path === '/x')` | `app.get('/x', handlerX)` |
| FastAPI: `def dispatch(action)` | `@app.get('/x')` |
| Gin: 路由在 `main()` 内联 | `r.Group('/orders').GET(...)` 抽到 `RegisterRoutes` |
| Spring: `if/else` 分发 | `@GetMapping('/x')` |

**影响**：手写分发不被识别为 `kind:route`，agent 搜 `kind:route` 找不到

---

## A12 字符串 union 状态

| ❌ `type X = 'a' \| 'b'` | ✅ `enum X { A = 'a', B = 'b' }` |
|---|---|

**影响**：type union 不展开 `enum_member` 节点，`query "Status.Pending"` 模糊匹配；enum 版精准命中

---

## 风格建议（不影响搜索准确性，仅供参考）

以下规则由 `verify-spec.mjs` 静态检测，违反不影响 `codegraph_*` 查询结果：

- `wildcard-re-export`（`export * from`）— 实测函数仍可搜到
- `deep-nesting`（> 3 层嵌套）— 实测 signature 不变
- `non-null-assertion`（`!.`）— 实测 signature 不变

仍建议遵守（代码可读性），但不阻塞搜索准确性。