# v0.9 新发现测试结果（codegraph 源码探索）

> 14 个 codegraph 内部行为的实测验证。基于 `/Users/soap/Documents/code-rule-codegraph/codegraph-main/src/` 源码扫描
> 标准：信息完整性 —— 违反后 codegraph 索引中关键信息【缺失】或【错误】→ 进 CLAUDE.md

## 高优先级（5 个，全部进 CLAUDE.md 候选）

### #1 fieldChannelEdges —— 标准事件通道命名

**位置**：`src/resolution/callback-synthesizer.ts:32-36, 142-196`
- REGISTRAR_NAME = `^(on[A-Z]\w*|subscribe|addListener|addEventListener|register|watch|listen|addCallback)$`
- DISPATCHER_NAME = `(emit|trigger|notify|dispatch|fire|publish|flush)/i`
- 触发条件：方法名匹配 registrar/dispatcher + 内部 `this.<field>.add/push/set(`

**实测**：
- good: `EventBus.onUpdate + trigger` 模式 → `EventBus::trigger → Component::refresh` 边建立
- bad: `EventBus.addHandler + fire`（非 onXxx 命名）→ 0 边，callers 空

**CLAUDE.md 候选**：✅ 进。建议：
> 自建事件总线用标准命名（`onXxx` / `subscribe` / `register` 做注册端，`emit` / `trigger` / `dispatch` / `notify` 做派发端）—— 否则调用链断裂

### #2 closureCollectionEdges —— 集合派发模式

**位置**：`src/resolution/callback-synthesizer.ts:64-67, 213-270`
- Dispatcher: `<field>.forEach` 调用
- Registrar: `<field>.append / .add / .push / .insert`
- 必须 dispatcher 和 registrar 使用**同名字段**；扇出上限 CC_FANOUT_CAP=8

**实测**：
- good: `Pipeline.streams.push + .forEach` → `Pipeline::run → Source::process` 边建立
- bad: 字段名 `items` vs `streams` 不匹配 → 0 边

**CLAUDE.md 候选**：✅ 进。建议：
> 集合类（pipelines / listeners / streams）注册和派发必须用**同名字段**（如 `this.streams.push` + `this.streams.forEach`）

### #3 eventEmitterEdges —— Node EventEmitter 模式

**位置**：`src/resolution/callback-synthesizer.ts:37-38, 274-321`
- ON_RE: `\.on('eventName', handler)`
- EMIT_RE: `\.emit('login'`
- 扇出上限 EVENT_FANOUT_CAP=6

**实测（v0.9 round 2，codegraph 0.9.7）**：
- 多种代码形态跑出来 `callers:onLogin` 都是 0：
  - `import { EventEmitter } from 'events'` + `bus.on/emit` → 0 caller
  - 顶层 `const bus = { on, emit }` → 0 caller
  - `class EventBus { on, emit }` + `new EventBus().emit(...)` → 0 caller
- 源码分析显示 `eventEmitterEdges` 函数已实现并被调用（line 274 + 2679），但 0.9.7 实测未触发

**CLAUDE.md 候选**：❌ 不进（v0.9 撤回）。理由：
> codegraph 0.9.7 实测 `eventEmitterEdges` 失效，违反此规则不导致索引信息缺失。等 codegraph 修复后再回归测试。
>
> 注：现有 CLAUDE.md 第 3 条 `obj[propName]()` / `handlers[name]()` 已覆盖字符串键派发反模式，无需新加。

### #4 reactRenderEdges —— React setState → render

**位置**：`src/resolution/callback-synthesizer.ts:39, 341-379`
- `this.setState(` 触发，class 内 `render()` method 作为目标
- 配套 `flutterBuildEdges`（Dart `setState` → `build`）

**实测**：
- good: `class Counter { increment() { this.setState(...) } render() {} }` → `Counter::increment → render` 边建立，render 3 callers
- bad: `increment() { this.applyUpdate(...) }`（非 setState 命名）→ 0 边，render 0 callers

**CLAUDE.md 候选**：✅ 进。建议：
> React/Flutter class 组件用标准 `setState` / `this.setState`（Flutter）命名 —— codegraph 自动建 render 边。改名 `applyUpdate` / `updateState` 会断开调用追踪

### #5 matchByQualifiedName partial qualified 匹配

**位置**：`src/resolution/name-matcher.ts:367-405`
- 1 候选 → 接受（confidence 0.95）
- 多候选 → `qualifiedName.endsWith(ref)` partial（confidence 0.85）

**实测**：
- 跨文件同名 class + 显式 import：✅ 正确解析（`Bar::use → dao::Foo::create`）
- 同文件 nested namespace（`app.dao.Repo` + `app.service.Repo`）：❌ 解析到错误目标（指向 `service` 而非 `dao`）

**CLAUDE.md 候选**：❌ 不进（这是 codegraph 内部限制，用户无法通过代码风格规避 —— 同文件同名 class 配合 namespace 本身就是反模式，可由 N.2 同名跨 class 部分覆盖）

## 中优先级（5 个，部分进）

### #6 conformance fallback (resolveMethodOnType) —— 协议/接口 default method

**位置**：`src/resolution/name-matcher.ts:407-484`
- 找不到方法时递归走 extends/implements 边的 supertype
- 深度 4，跨 supertype 找方法

**实测**：难单独测（需构造多态链），跳过。

**CLAUDE.md 候选**：不进（用户无法控制 fallback 行为，已由 T.3 显式 extends/implements 覆盖）

### #7 LANGUAGE_FAMILY 跨族门控（4 族：jvm/apple/web/dotnet/c）

**位置**：`src/resolution/name-matcher.ts:113-167` + `src/resolution/index.ts:1380-1386`
- references / function_ref 同族才保留候选
- imports 仅排除**两个都是已知族**的跨族对
- calls 不过滤

**实测**：跨族（TS vs Swift）已被 M.2 覆盖。Razor ↔ C# 跨族互通已工作。

**CLAUDE.md 候选**：不进（M.2 已覆盖）

### #8 bareFnOnly 副作用 —— JS/TS 裸标识符只匹配 function

**位置**：`src/resolution/name-matcher.ts:199-204, 233-240`
- 原因：TS class 字段在提取时被当 method，不限制会误吸参数名
- 影响：JS/TS 里把方法当值传（`run(h.process)`）不会建边；但 `run(() => h.process())` 会建边

**实测**：
- `run(h.process)`：callers of process = 0
- `run(() => h.process())`：callers of process = 1 (run)
- 直接调用 `h.process()`：callers of process = 1 (caller)

**CLAUDE.md 候选**：✅ 弱进。建议：
> TS/JS 把方法当值传时优先用 `() => obj.method()`（lambda）而不是裸 `obj.method` —— 后者不会建 call 边

### #9 FTS5 索引字段限制

**位置**：`src/db/schema.sql:98-106`
- 索引字段：id / name / qualified_name / docstring / signature
- 不索引：annotation / decorator / type_parameters / returnType / 中文 docstring

**实测**：
- `name:auth` → 命中 authenticateUser ✓
- 搜 `Promise` → 命中（signature 进 FTS）✓
- 搜 `@deprecated` → 0 命中（annotation 不在 FTS）✗
- 搜中文 "验证" → 0 命中（中文不进 token）✗

**CLAUDE.md 候选**：不进（属于 codegraph 能力限制，应记录在 00-capability-matrix.md C.4）

### #10 query 字段语法

**位置**：`src/search/query-parser.ts:66-147`
- 已知前缀：kind: / lang: / language: / path: / name:
- 未知前缀回退到 FTS 纯文本

**实测**：
- `kind:function` / `kind:method` / `kind:class`：✓ 过滤
- `lang:typescript`：✓ 过滤
- `path:index`：✓ 匹配 filePath
- `name:auth`：✓ prefix 匹配
- 未知前缀 `type:User`：回退 FTS 文本搜索 → 0 命中

**CLAUDE.md 候选**：不进（属于工具用法，应记录在 00-capability-matrix.md C.4 和查询地图）

## 低优先级（4 个，不进）

### #11 C# 路由识别（[Route] + [HttpGet]）

**位置**：`src/resolution/frameworks/csharp.ts:142-171`
- 类级 `[Route("api/[controller]")]` + 方法级 `[HttpGet]` / `[HttpPost]`
- bare `[HttpGet]`（无路径）也识别
- 类级 `[ApiController]` 是 ASP.NET 标识

**CLAUDE.md 候选**：不进（per-language csharp.md 已覆盖；CLAUDE.md 只列通用规则）

### #12 Spring 事件总线（@EventListener + publishEvent）

**位置**：`src/resolution/callback-synthesizer.ts:2204-2271+`
- 监听端：`@EventListener` / `@TransactionalEventListener` 注解 + `ApplicationListener<>` 接口
- 发布端：`\.publishEvent\s*\(\s*new\s+([A-Z]\w*)` 抓类名

**CLAUDE.md 候选**：不进（per-language java.md 覆盖；Spring 用户群体已熟悉）

### #13 Rails controller#action 字符串

**位置**：`src/resolution/frameworks/ruby.ts:11-65`
- `claimsReference`: `/^[\w/]+#\w+$/`
- 拆 controller → 在 `app/controllers/` 找 class、剥离 `Controller` 后缀、再找 `action` method
- 识别 Model / XxxController / XxxHelper / XxxService / XxxJob 后缀路径

**CLAUDE.md 候选**：不进（per-language ruby.md 覆盖）

### #14 TS class 字段（箭头函数）→ method 节点

**位置**：`src/extraction/languages/typescript.ts:16-39` `classifyTsClassMember`
- 规则：`field_definition` 中，若赋值为 `arrow_function` / `function_expression` / `call_expression` 参数里有 → `method`，否则 `property`

**CLAUDE.md 候选**：不进（这是提取器设计而非 bug；与 T.1 字段误分类相关但机制不同）

## v0.9 CLAUDE.md 增删改决定

### 必避新增 4 条（v0.9 round 2 撤回 CB.3）

| 规则 | 简短说明 | 0.9.7 实测 |
|---|---|---|
| 事件总线非标准命名 | `addHandler/fire` 改用 `onXxx/emit` | ✅ good `callees:trigger` 1 callee (`refresh`) |
| 集合派发字段名不匹配 | dispatcher / registrar 用同字段名 | ✅ good `callees:run` 1 callee (`process`) |
| ~~自建事件总线用字符串键~~ | ~~改用 EventEmitter.on/emit~~ | ❌ **v0.9 round 2 撤回**：0.9.7 `callers:onLogin` = 0（多形态测试均失败） |
| React/Flutter setState 重命名 | 用 `setState` / `this.setState` 标准命名 | ✅ good `callees:increment` 1 callee (`render`) |
| TS 方法引用当值（弱约束） | 用 `() => obj.method()` 而非裸 `obj.method` | （弱约束未独立 fixture，沿用 v0.8 结论） |

### 必做新增 0 条

（所有新规则都是「避免 X」形式）

### 不进

| 项 | 不进理由 |
|---|---|
| #3 eventEmitterEdges | v0.9 round 2 撤回（0.9.7 失效），等 codegraph 修复 |
| #5 nested namespace 误解析 | codegraph 限制，用户不可控 |
| #6 conformance fallback | T.3 已覆盖（显式 extends/implements） |
| #7 LANGUAGE_FAMILY 跨族 | M.2 已覆盖 |
| #9 FTS5 字段限制 | 记录在 00-capability-matrix.md C.4 |
| #10 query 字段语法 | 记录在 00-capability-matrix.md C.4 |
| #11-#14 框架特定 | per-language 文档已覆盖 |
