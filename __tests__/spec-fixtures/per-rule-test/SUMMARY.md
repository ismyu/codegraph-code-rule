# Per-Rule 测试结果汇总

> 标准：信息完整性 —— 违反后 codegraph 索引中关键信息【缺失】或【错误】→ 进 CLAUDE.md
> 最终裁定：v0.8（2026-06-24）—— **8 条进 CLAUDE.md**（6 新增 + 2 已覆盖确认）

## v0.10 verify-spec.mjs 多语言检测覆盖（修复名实不符）

> 详细见 [CHANGELOG v0.10](../../../codegraph-spec/docs/CHANGELOG.md)。本段记多语言规则真假阳/阴实测（subagent 复核五项全 PASS）。

**背景**：verify-spec.mjs 声明 18 语言但规则全是 JS/TS regex，扫 Python `def procUR` 返 `0 violations` 假合规。

**新增/扩展 + 实测证据**：

| 规则 | 语言 | 实测证据 |
|---|---|---|
| `short-identifier`（新增，info） | ts/py/java | N.3 三语言各报 procUR+calcOT（共 6）；good.* 零报；codegraph-main/src 143 文件 **0 误报** |
| `error-swallow`（扩 Python） | py | `except+pass` 报（单行 + 多行体各 1） |
| `dynamic-method-call`（扩 getattr） | py | `getattr(o,n)()` + `dict[key]()` 报；CP.3 bad.py `#` 注释行不误报 |
| `#` 注释过滤（lang 感知） | py/ruby | CP.3 bad.py L1 注释含 `handlers[name]()` 文本不再误报；Rust `#` 属性宏不过滤 |

**已知漏报**：`vldEml`（无连续大写的辅音缩写）—— 3 处 ts/py/java 均漏，启发式局限（连续 ≥2 大写），文档标注；完美检测需常用词白名单，过度工程。

**codegraph 索引可达性**（规则必要性不回归）：N.3 bad.py 短缩写 `process_user_registration` / `validate_email_address` / `calculate_order_total` 自然语言搜索全 no results；good 完整命名全命中。

**未覆盖**（待补，缺 fixture）：Go/Rust/Swift/Kotlin/Dart/C++/PHP/Ruby 语言特有反模式。Java `Map.get().apply()` 派发（误报风险高，由 codegraph query 侧体现）。

---

## v0.8 最终决定

### 必做（CLAUDE.md）

| 规则 | 状态 | 实测证据 |
|---|---|---|
| 公共 API 显式类型 | ✅ 已进 | T.1：signature 降级为 `(id)`；field→method 误分类 |
| 状态用 enum | ✅ 已进 | T.6：`Pending` 在 union 0 命中，在 enum 命中 enum_member |
| 函数体 ≤ 50 行 | ✅ 已进 | F.1：节点 1 vs 4（explore 截断） |
| 路由用框架形式 | ✅ 已进 | CP.5：Go/Gin 识别 route 节点，TS/Express 在 0.9.7 验证不充分 |
| 错误类型显式 | ✅ 已进 | CP.8：error 类节点丢失 |
| **函数职责单一** | 🆕 新增 | F.6：节点 1 vs 4（顶层 function 仍能搜但职责不可分） |
| **依赖单向（三层架构）** | 🆕 新增 | M.6：call 路径方向不同（domain 直接 import infra） |

### 必避（CLAUDE.md）

| 规则 | 状态 | 实测证据 |
|---|---|---|
| `export default { ... }` | ✅ 已进 | N.1：12 handler 完全消失 |
| 全局 `Services.foo()` | ✅ 已进 | CP.2：callees 0 |
| `obj[propName]()` / 字符串 callback | ✅ 已进 | N.7 / CP.1：callees 0 |
| 空 catch | ✅ 已进 | CP.8：error 处理路径消失 |
| `utils.ts` / `helpers.ts` | ✅ 已进 | M.1：domain context 缺失 |
| `as any` | ✅ 已进 | T.2：signature 降级 |
| 循环 import | ✅ 已进 | M.4：callee 节点丢失 |
| **短缩写标识符** | 🆕 新增 | N.3：自然语言查询召回 0 |
| **闭包作业务关键路径** | 🆕 新增 | F.4：lambda 逻辑无 method 节点 |
| **动态方法分发** | 🆕 新增 | CP.3：handler 函数索引丢失（execute 1 callee → 3 callees） |
| **魔法字符串映射** | 🆕 新增 | CP.9：handler 函数索引丢失（同 CP.3 机制） |

### 不进（25 条）

| 类别 | 规则 | 不进理由 |
|---|---|---|
| 命名 | N.2 / N.4 / N.5 / N.6 | 信息可找到，差在精度/可读性 |
| 模块 | M.2 / M.3 / M.5 / M.7 | 信息可找到，差在结构 |
| 函数 | F.2 / F.5 | signature 相同，差在风格 |
| 类型 | T.3 / T.4 / T.5 / T.7 | 信息可找到，差在质量 |
| 调用 | CP.4 / CP.5* / CP.6 / CP.7 | 信息可找到，差在结构 |

*CP.5（框架路由）—— codegraph 0.9.7 不支持 TS/Express 路由提取，v0.5 Go/Gin 已实测进 CLAUDE.md。

## 01-naming-conventions

| 规则 | bad 现象 | good 现象 | 判定 |
|---|---|---|---|
| N.1 命名空间 | class 节点 0 个，handler 完全消失 | class + 2 method | ✅ 进（已进） |
| N.2 同名跨 class | 2 function（userDelete/orderDelete） | 2 method（UserService::delete/OrderService::delete） | ❌ 不进（filePath 区分） |
| N.3 短缩写 | 3 function（procUR/vldEml/calcOT），自然语言"validate"0 命中 | 3 function（processUserRegistration 等） | ⚠️ 边界（信息存在但 NL 查询失败） |
| N.4 命名风格 | enum_member 全部可搜（大小写不敏感） | 同 | ❌ 不进（纯风格） |
| N.5 参数命名 | function `apply` 找到；`discountCode` 0 命中 | `applyDiscount` + `discountCode` 都找到 | ❌ 不进（信息能找到） |
| N.6 导出一致 | class 仍索引 | 同 | ❌ 不进（class 索引未消失） |
| N.7 字符串 callback | callees 0（已实测） | 5 callees | ✅ 进（已进） |

## 02-module-organization

| 规则 | bad 现象 | good 现象 | 判定 |
|---|---|---|---|
| M.1 文件路径=命名空间 | 5 个顶层 function（utils 混杂） | 3 个 class | ⚠️ 边界（domain context 缺失，但函数能找到） |
| M.2 跨语言同名 | class Request/Response（仅 TS） | HttpRequest/HttpResponse | ❌ 不进（同家族门控已隔离） |
| M.3 重新导出桶 | bad/good 完全相同结果 | 同 | ❌ 不进（class 仍索引） |
| M.4 循环导入 | createA.callees 缺 ClassB（已实测） | 完整 | ✅ 进（已进） |
| M.5 内部私有实现 | function publicFunc 找到；privateHelper 0 命中 | 同 | ❌ 不进（私有就该不可见） |
| M.6 三层架构 | Order.save 直接调 db（callee 是 db） | 通过 OrderRepository interface | ⚠️ 边界（call 路径不同） |
| M.7 核心类型位置 | 都在 utils namespace | 顶层 export | ❌ 不进（都能搜到） |

## 03-function-shape

| 规则 | bad 现象 | good 现象 | 判定 |
|---|---|---|---|
| F.1 函数体 ≤ 50 行 | 1 function `processOrder`（250 行整体） | 1 class OrderProcessor + 4 method | ⚠️ 边界（信息在 body 里，但 explore 输出截断） |
| F.2 嵌套 | 1 function `process` | 1 function `process`（early return） | ❌ 不进（signature 相同） |
| F.3 字符串函数值 | 同 N.7 | 同 N.7 | ✅ 进（已进） |
| F.4 闭包/箭头 | `isValid` 0 命中（lambda 闭包无 method 节点） | `ItemFilter::isValid` 命中 | ⚠️ 边界（filterItems body 仍可见） |
| F.5 参数数量 | `sendEmail` 找到（signature 完整） | 同 | ❌ 不进（仅 signature 长短） |
| F.6 SRP | 1 function `loginAndLogAndEmailAndCache` | 1 class + 4 method | ⚠️ 边界（顶层 function 仍能搜到） |

## 04-type-system

| 规则 | bad 现象 | good 现象 | 判定 |
|---|---|---|---|
| T.1 显式类型 | signature 降级为 `(id)` / `(user)`；`repository` 误识别为 method | 完整 signature + 正确 constructor | ✅ 进（已部分覆盖在 CLAUDE.md "public 函数显式类型注解"，实测确认必要） |
| T.2 as any | signature 降级为 `(id: any): any`（已实测） | 完整 signature | ✅ 进（已进） |
| T.3 extends/implements | PgUserRepo + UserService 都索引 | + UserRepository interface | ❌ 不进（class 仍索引） |
| T.4 泛型参数命名 | Repository<T, K> | Repository<TEntity, TId> | ❌ 不进（仅 FTS token 质量） |
| T.5 深度类型操作 | 1 function createOrder | 1 function + Order interface | ❌ 不进（都索引） |
| T.6 enum vs union | "Pending" 0 命中（type union literal 不索引） | "Pending" 命中 enum_member | ✅ 进（已进） |
| T.7 DI 类型 | 1 import + 1 class | 1 interface + 1 class | ❌ 不进（结构差异，callee 都能追） |

## 05-call-paths

| 规则 | bad 现象 | good 现象 | 判定 |
|---|---|---|---|
| CP.1 字符串 callback | 同 N.7 | 同 N.7 | ✅ 进（已进） |
| CP.2 service locator | callees 0（已实测） | 完整 | ✅ 进（已进） |
| CP.3 动态分发 | execute 1 callee（找不到 handlers.create/update/delete） | execute + 3 method（create/update/delete） | ✅ 进（handler 函数索引丢失） |
| CP.4 继承链深度 | UserService1/2/3/4 全部找到 | 1 class | ❌ 不进（extends 边不影响 callee） |
| CP.5 框架路由 | handle 找到；routes 节点（无 route 节点） | （0.9.7 不识别 TS route 节点） | ⚠️ 跳过（0.9.7 Express 框架解析未验证） |
| CP.6 中间件链 | handle 找到；嵌套 callback | 同 handle | ❌ 不进（都能追到 nested 函数） |
| CP.7 状态机 | Order 1 个；ship 1 method | + OrderStatus enum + TRANSITIONS | ❌ 不进（都能索引） |
| CP.8 错误传播 | fetchUser 找到（error 类型丢失，已实测） | + NotFoundError class | ✅ 进（已进） |
| CP.9 魔法字符串映射 | execute 1 callee | execute + 3 method | ✅ 进（handler 索引丢失） |

## 总览（推荐 CLAUDE.md 增删改）

### 已实测确认进 CLAUDE.md（保持）

| 规则 | 文档 | 进理由 |
|---|---|---|
| N.1 命名空间 | 01-naming | class 节点消失 |
| N.7 字符串 callback | 01-naming | callees 空 |
| M.4 循环导入 | 02-module | callee 节点丢失 |
| F.3 字符串函数值 | 03-function | 同 N.7（重复） |
| T.2 as any | 04-type | signature 降级 |
| T.6 enum vs union | 04-type | enum_member 节点消失 |
| CP.1 字符串 callback | 05-call-paths | 同 N.7（重复） |
| CP.2 service locator | 05-call-paths | callees 空 |
| CP.3 动态分发 | 05-call-paths | handler 函数索引丢失 |
| CP.8 错误传播 | 05-call-paths | error 类型节点丢失 |
| CP.9 魔法字符串映射 | 05-call-paths | handler 函数索引丢失 |

**共 11 条**（与当前 CLAUDE.md 已进的 7 条对比，新发现 4 条：F.3 / CP.3 / CP.9 / 重新归类的 T.6）

### 新发现建议进（边界，需主人裁定）

| 规则 | 文档 | 进理由 | 风险 |
|---|---|---|---|
| N.3 短缩写 | 01-naming | 自然语言查询召回 0 | 进 = 强制长命名 |
| T.1 显式类型 | 04-type | field→method 误分类 | 已部分覆盖（CLAUDE.md "public 函数参数/返回值显式类型注解"） |
| F.1 函数体 ≤ 50 行 | 03-function | explore 输出截断（节点数 1 vs 4） | 影响 explore 调用 |
| F.4 闭包 | 03-function | lambda 逻辑无 method 节点 | 进 = 强制提取 method |
| F.6 SRP | 03-function | 顶层 function 仍能搜但职责不可分 | 影响 codegraph_context 输出 |
| M.1 文件路径 | 02-module | 已知进（utils.ts 在 CLAUDE.md） | 已有部分覆盖 |
| M.6 三层架构 | 02-module | call 路径方向不同 | 结构质量 |

### 确认不进（纯风格/质量）

| 规则 | 文档 | 不进理由 |
|---|---|---|
| N.2 / N.4 / N.5 / N.6 | 01-naming | 信息可找到，差在精度/可读性 |
| M.2 / M.3 / M.5 / M.7 | 02-module | 信息可找到，差在结构 |
| F.2 / F.5 | 03-function | signature 相同，差在风格 |
| T.3 / T.4 / T.5 / T.7 | 04-type | 信息可找到，差在质量 |
| CP.4 / CP.6 / CP.7 | 05-call-paths | 信息可找到，差在结构 |
| CP.5 框架路由 | 05-call-paths | codegraph 0.9.7 不支持 TS route 提取（v0.5 已有） |
