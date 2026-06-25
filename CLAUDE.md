# CLAUDE.md

> 让代码在 codegraph 里可被准确搜索的编码规范。
> 通用的编码规则全部内联于此（agent 无需跳转）；工具手册 / 语言特定 / 变更记录见末尾「深入参考」。

## 0. codegraph 追踪不到的盲区（编码前必知）

codegraph 是静态索引，以下**完全不可见**，必须改用静态可识别写法：

- **注释代码 / 字符串字面量** —— `"调用 doSomething()"` 不提取（除非框架路由模式）
- **运行时反射 / 动态 import** —— `require(\`./${name}\`)` / `import(name)` / 计算路径
- **元编程** —— 宏（`#define`）、模板元编程、装饰器工厂内部
- **计算属性访问** —— `obj[propName]()` / `getattr(obj, name)()`
- **字符串 callback** —— `setTimeout('fn', ms)` / `handlers[name]()`

以下**部分可见**（不要依赖）：

- 回调注册 `eventBus.on('x', handler)` —— handler 静态可见，事件名 `'x'` 的派发目标不可见
- 反射调用 —— 仅当方法名是字面量时才解析

## 1. 命名

### 1.0 总则（通用命名素养）

1. **一名一义** —— 作用域内一名一概念；同概念全库只用一个名；同名字段跨表必须同义
2. **自带类型 + 意图 + 范围**（脱离上下文可读）—— 外键 `<表>_id`、布尔 `is_/has_`、时间 `_at`、金额 `_amount`；裸 `data/info/status` 必须加限定
3. **名实相符** —— 词性 / 复数 / 前缀反映真实类型与行为（`get` 不改状态、`_at` 为时间戳、复数表集合）

**禁**：通用词、同名跨义 / 异名同义、歧义缩写、类型行为误导、跨层 / 跨表同名漂移。
> 库内既有约定冲突时库内优先、标注例外。

### 1.1 codegraph 视角细则

| 规则 | ❌ 错 | ✅ 对 |
|---|---|---|
| **N.1 命名空间完整** | `export default { Foo }` / `module.exports={findById,delete}` | `export class UserService { static findById(); static delete(); }`（qualified_name=`UserService::findById`）|
| **N.2 避免同名歧义** | `utils/date.ts` 与 `utils/text.ts` 都导出 `format()` | 拆命名空间：`DateUtils.format()` / `TextUtils.format()` |
| **N.3 搜索友好标识符** | `procUR` / `vldEml` / `calcOT` | `processUserRegistration` / `validateEmailAddress` / `calculateOrderTotal` |
| **N.4 常量 / 枚举一致** | `enum { pending, CONFIRMED, cAnCeLlEd }`（混用） | `enum OrderStatus { Pending, Confirmed, Cancelled }`（PascalCase 一致）|
| **N.5 参数名反映意图** | `apply(o: Order, c: string)` | `applyDiscount(order: Order, discountCode: string)` |
| **N.6 具名导出** | `export * from './UserService'` / `export default {...}` | `export { UserService } from './UserService'` |
| **N.7 不用魔术字符串作函数引用** | `setTimeout('handler', 100)` / `window['handleLogin']()` | `setTimeout(handler, 100)` / `window.handleLogin()` |

> 中文标识符不进 FTS token（正则要求 `[A-Za-z_$][\w$]*`），搜索失效 —— **禁用**。

## 2. 模块组织

| 规则 | ❌ 错 | ✅ 对 |
|---|---|---|
| **M.1 文件路径 = 命名空间** | `src/utils.ts`（3000 行混杂） | `src/orders/OrderService.ts`、`src/users/UserService.ts` |
| **M.2 避免跨语言同义命名** | TS `Apple` + Swift `Apple` | `AppleWebClient` / `AppleAppClient`（领域限定）|
| **M.3 避免 barrel 聚合** | `export * from './UserService'` | 具名导出；顶层 barrel ≤ 5–10 个 export |
| **M.4 避免循环导入** | `a.ts` ↔ `b.ts` | 单向 DAG；共享类型提 `types.ts`；类型用 `import type` |
| **M.5 私有实现隔离** | 公共导出 + `_privateHelper()` 混杂 | `src/orders/_internal/pricing.ts` 显式私有目录 |
| **M.6 三层架构单向依赖** | OrderService 直接 import PostgresRepo | domain → application → infrastructure（domain 不依赖上层）|
| **M.7 核心类型放核心位置** | `utils/core-types.ts` 被多方引用却在叶子 | `src/core/types.ts`（被引用最多的放核心）|

## 3. 函数形态

| 规则 | ❌ 错 | ✅ 对 |
|---|---|---|
| **F.1 体 ≤ 50 行** | `process()` 内联 validate/price/persist/notify（250 行） | `process()` 调 `this.validate()` / `this.price()` / `this.persist()` |
| **F.2 嵌套 ≤ 3 层** | `if{if{if{if{}}}}`（4 层） | early return + guard clause |
| **F.3 不用字符串 callback** | `setTimeout('handleLogin',100)` / `eventBus.on('login','handleLogin')` | `setTimeout(handleLogin,100)` / `eventBus.on('login',handleLogin)` |
| **F.4 避免闭包作业务关键路径** | `list.filter(item => { /* 5+ 行逻辑 */ })` | 提取为命名 method（`this.validateItem`）|
| **F.5 参数 ≤ 5** | `sendEmail(to,from,subject,body,isHtml,attachments,cc,bcc)`（8 个） | `sendEmail({ to, subject, body, ... }: SendEmailOptions)` |
| **F.6 职责单一 SRP** | `loginAndLogAndEmailAndCache()` | `login()` / `logMetrics()` / `sendEmail()` 各一函数 |

> F.1 经验值：>50 行影响 explore 预算；>100 行必须拆；>200 行无法被 codegraph 完整呈现。

## 4. 类型系统

| 规则 | ❌ 错 | ✅ 对 |
|---|---|---|
| **T.1 公共 API 显式类型** | `async findById(id) { ... }`（无类型） | `async findById(id: string): Promise<User \| null>` |
| **T.2 不用 `as any` / `@ts-ignore`** | `parse(raw: any)` / `value as any` / `// @ts-ignore` | `parse(raw: unknown)` + 类型守卫 |
| **T.3 显式 extends / implements** | `class PgUserRepo { find(){} save(){} }`（鸭子） | `class PgUserRepo implements UserRepo { find(){} save(){} }` |
| **T.4 泛型语义命名** | `Repository<T, K = string>` | `Repository<TEntity, TId = string>`（signature 进 FTS）|
| **T.5 避免深度类型操作** | `Omit<Order,'id'\|'createdAt'> & { status?: ... }` 内联 | 命名别名 `type CreateOrderInput = Omit<Order,'id'\|'createdAt'>` |
| **T.6 enum vs 联合** | `type OrderStatus = 'draft'\|'pending'\|...` | `enum OrderStatus { Draft='draft', Pending='pending', ... }`（生成 enum_member 节点）|
| **T.7 DI 类型显式** | `import { db } from '../db'` 全局单例 | `constructor(private readonly deps: UserServiceDeps)` |

## 5. 调用路径

### 5.1 基础规则

| 规则 | ❌ 错 | ✅ 对 |
|---|---|---|
| **CP.1 不用字符串 callback** | `setTimeout('fn',1000)` / `app.post('/x','handler')` | `setTimeout(fn,1000)` / `app.post('/x', handler)` |
| **CP.2 避免 service locator** | `Services.db.query(...)` / `services.payment.charge()` | 构造器注入 `constructor(private payment: PaymentService)` |
| **CP.3 避免动态分发** | `handlers[eventName]()` / `getattr(obj,name)()` / `eval()` | `switch (name) { case 'x': return this.x() }` 或直接属性 |
| **CP.4 继承 ≤ 3 层** | `A extends B extends C extends D` | 浅继承 + 组合 |
| **CP.5 用框架识别路由** | `{ '/orders/:id': 'getOrderHandler' }[path]()` | `app.get('/orders/:id', getOrder)` / `@GetMapping` / `r.Group()` / `<Route>` |
| **CP.6 中间件 ≤ 5 层** | 嵌套回调 `auth(req,res,()=>validate(req,res,...))` | 数组声明 `app.post('/x', auth, validate, rateLimit, handler)` |
| **CP.7 状态机显式建模** | 散落 `if(status==='draft' && ...)` | `enum OrderStatus` + `Record<OrderStatus, OrderStatus[]>` 转移表 |
| **CP.8 错误显式传播** | `catch(e){ return null }` / `const x = repo.find()!` | `class OrderNotFoundError extends Error` + `if(!o) throw new OrderNotFoundError(id)` |
| **CP.9 避免魔法字符串映射** | `{create:fn, update:fn}[cmd.type]()` | `switch(cmd.type){ case 'create': return this.create(cmd) }` |

### 5.2 合成边关键写法（codegraph 追踪 callback / render 的前提）

codegraph 靠命名模式识别合成边（`callback` / `react-render` / `jsx-render`）。命名偏离则边丢失：

| 规则 | ❌ 错 | ✅ 对 |
|---|---|---|
| **事件总线标准命名** | 自创动词 `regXxx` / `fire` / `broadcast` | 注册端 `onXxx` / `subscribe` / `register`；派发端 `emit` / `trigger` / `dispatch` / `notify` |
| **集合派发字段名一致** | `this.streams.push(fn)` 注册 + `this.listeners.forEach(fn)` 派发（异名） | dispatcher 与 registrar 用**同名字段**（`this.streams.push` + `this.streams.forEach`）|
| **React / Flutter 标准 setState** | `applyUpdate()` / `updateState()` 自创方法 | React `this.setState(...)`；Flutter `setState(() => ...)`（触发 `react-render` 合成边）|
| **方法当值传** | 裸 `obj.method` 当 callback 传（不建 call 边） | `() => obj.method()`（弱约束，保证 function_ref 解析）|

## 6. 反模式速查（A1–A12）

| # | 反模式 | 影响 |
|---|---|---|
| **A1** | 匿名导出 `export default {...}` / `export default class` / `export default function` | `query "createUser"` → No results（handler 全消失）|
| **A2** | `module.exports = { find, save, del }`（CJS 聚合） | 同 A1，聚合成员索引不到 |
| **A3** | 服务定位器 `Services.db.query()` / `import { db }` 全局单例 | `callees createUser` → 空（call graph 断裂）|
| **A4** | 字符串 callback / 动态分发 `setTimeout('fn')` / `obj[p]()` / `eval()` | `callees main` → 空 |
| **A5** | `as any` / `@ts-ignore` | signature 降级为 `(x:any):any` |
| **A6** | 巨型函数 > 50 行 | `node processOrder` body 被截断 |
| **A7** | 错误吞掉 `catch(e){ return null }` / `throw new Error('failed')` | error 路径消失，看不到错误类节点 |
| **A8** | utils 桶 `src/utils.ts` / `helpers.ts` / `misc.ts` 业务混杂 | 缺 domain context，搜索定位差 |
| **A9** | 循环 import `a ↔ b` | `callees` 丢失节点 |
| **A10** | 鸭子类型（无 `implements`） | 缺 implements 边，不知 class 实现哪个 interface |
| **A11** | 手写字符串路由表 / if-else 分发 | 不识别为 `kind:route`，搜不到 |
| **A12** | `type X = 'a'\|'b'` 状态 | 不展开 enum_member，`query "X.A"` 模糊匹配 |

**Java 反例补充**：

- **A6 Java 版**：方法签名 `modifier returnType methodName(...)` 同样适用 — 实证 `myuu-audit-agent` 中 `randomSampling` 177 行 / `cutoffTestAutoSampling` 178 行 / `getVoucherFillPlan` 148 行均为单方法超长，详情见 [java.md §JAVA.11](codegraph-spec/docs/per-language/java.md#java11方法体--50-行)。
- **A7 Java 版**：单行 `} catch (Exception e) { log.debug(...); }` 是 Spring 项目常见吞错模式 — codegraph 看不到错误传播路径。自定义业务异常类 + `throws` 声明是规范形式，详见 [java.md §JAVA.6 / §JAVA.14 / §JAVA.15](codegraph-spec/docs/per-language/java.md)。
- **A8 Java 版**：文件名后缀 `*Utils.java` / `*Util.java` / `*Helper.java` 同样违反（实证：`myuu-audit-agent/utils/` 12 个工具类）。按业务域拆 `accounts/` `audit/` `reconciliation/`，详见 [java.md §JAVA.10 / §JAVA.13](codegraph-spec/docs/per-language/java.md#java10包结构--文件夹)。

## 7. 编码相关边界提醒

| # | 现象 | 应对 |
|---|---|---|
| **B1** | interface 方法不进 `kind:method` 搜索 | 用 `codegraph_explore "Foo charge"` 或搜实现类 method |
| **B2** | `type Status='a'\|'b'` 不展开 enum_member | 用 `enum` |
| **B3** | 超大函数（>50 行）body 被 explore 截断 | 拆分，每职责独立 method |
| **B5** | 方法内 `function inner(){}` 不进 qualified_name 链 | 提取为 private method |
| **B9** | `orderForm()` 返回 JSX 仍是 function 不是 component | 组件名 PascalCase（`OrderForm`）→ `kind:component` |

## 8. 校验（确认代码对 codegraph 友好）

### 静态扫描

```bash
node codegraph-spec/scripts/verify-spec.mjs <你的源码目录> --format=json > /tmp/v.json   # agent 读
```

- 必须 **0 error**；warning 可记录但不阻塞
- 命中反模式 → 直接修源码（不要加 IGNORE 注释绕开）

### 索引验证（改函数签名 / 类名 / 路由后）

```bash
codegraph init && codegraph index
codegraph query "<符号名>"           # 验证 definition 被索引
codegraph callers "<符号名>"        # 验证调用者边
codegraph callees "<符号名>"        # 验证被调用者边
```

- 期望：`query` 命中 definition，`callers`/`callees` 反映代码中的实际调用
- 索引缺失或边错乱 → 检查是否触发上述规则 → 改源码

## 9. 深入参考（agent 需要时再查）

| 需要 | 查 |
|---|---|
| codegraph 能力全貌、22 节点 / 12 边、query 语法、性能预算、语言支持 | `codegraph-spec/docs/00-capability-matrix.md` |
| 当前语言的具体规则（12 种语言） | `codegraph-spec/docs/per-language/<lang>.md` |
| 规则迭代依据 / 实测证据 | `codegraph-spec/docs/CHANGELOG.md` |
| 集成 / CI / Hook | `codegraph-spec/docs/INTEGRATION.md` |
| 反模式完整对照（实证） | `codegraph-spec/docs/06-anti-patterns.md` |
| 边界情况全集（B1–B15） | `codegraph-spec/docs/07-borderline-cases.md` |
