# CLAUDE.md

> 让代码在 codegraph 里可被准确搜索的编码规范。
> 完整规则与原理见 `codegraph-spec/docs/`。

## 必做

- public 函数参数 / 返回值显式类型注解
- 状态用 `enum`，不用 `type X = 'a' | 'b'`
- 函数 / 方法体 ≤ 50 行（拆分关键逻辑到命名 method）
- 路由用框架识别形式（`app.get/post` · `@GetMapping` · `r.Group()` · `<Route>`）
- 错误类型显式（`class XxxError extends Error`）
- **函数职责单一**（`login` / `logMetrics` / `sendWelcomeEmail` 各一函数，不混在 `loginAndLogAndEmailAndCache`）
- **依赖单向**（domain → application → infrastructure 三层，domain 不依赖 infrastructure）

## 必避

- `export default { ... }` / `export default class/function` / `module.exports = { ... }`
- 全局 `Services.foo()` / 单例依赖
- `obj[propName]()` / `setTimeout('name', ms)` / `eval()` / `handlers[name]()` / `getattr(obj, name)()`
- 字符串 callback / 字符串函数值（`setTimeout(handler, ms)` 而非 `setTimeout('handler', ms)`）
- 动态方法分发（`Record<string, Function>[name]()` → 用 `switch (name)`）
- 魔法字符串映射（`{ create: fn, update: fn }[cmd.type]()` → 用 `switch` / `if-else`）
- 空 `catch (e) { return null }`
- `utils.ts` / `helpers.ts` / `misc.ts` / `src/xxx.ts` 业务混杂
- `as any` / `@ts-ignore`
- 循环 `import`（a ↔ b）
- **短缩写标识符**（`procUR` / `vldEml` / `calcOT` → 完整命名 `processUserRegistration` / `validateEmailAddress` / `calculateOrderTotal`）
- **闭包和 inline 箭头函数作业务关键路径**（5+ 行 lambda 提取为命名 method）
- **自建事件总线用标准命名**（注册端 `onXxx` / `subscribe` / `register`，派发端 `emit` / `trigger` / `dispatch` / `notify`）
- **集合派发注册 / 派发同名字段**（`this.streams.push` + `this.streams.forEach`，dispatcher 与 registrar 字段名一致）
- **React/Flutter class 组件用标准 `setState` 命名**（React `this.setState`，Flutter `setState(() => ...)`），不要 `applyUpdate` / `updateState`
- **TS/JS 方法当值传用 `() => obj.method()` lambda**（弱约束，避免裸 `obj.method` 不建 call 边）

## 校验（确认代码对 codegraph 友好）

### 静态扫描

```bash
node codegraph-spec/scripts/verify-spec.mjs <你的源码目录> --format=json > /tmp/v.json   # agent读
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
- 索引缺失或边错乱 → 检查是否触发必避规则 → 改源码

## 查询地图（遇到 X 查 Y）

| 场景 | 查 |
|---|---|
| codegraph 能/不能做什么、query 语法、性能预算、限制盲区 | `codegraph-spec/docs/00-capability-matrix.md` |
| 命名空间 / 歧义命名 / 搜索友好标识符 / 具名导出 | `codegraph-spec/docs/01-naming-conventions.md` |
| 文件路径=命名空间 / 循环导入 / 三层架构 / 桶导出 | `codegraph-spec/docs/02-module-organization.md` |
| 函数行数 / 嵌套 / 闭包业务路径 / 参数 / SRP | `codegraph-spec/docs/03-function-shape.md` |
| 类型注解 / `as any` / extends / 泛型 / enum / DI | `codegraph-spec/docs/04-type-system.md` |
| callback / locator / 动态分发 / 框架路由 / 中间件 / 魔法映射 | `codegraph-spec/docs/05-call-paths.md` |
| 反模式速查（错 → 对 + 影响） | `codegraph-spec/docs/06-anti-patterns.md` |
| 边界案例（现象 → 应对） | `codegraph-spec/docs/07-borderline-cases.md` |
| 当前语言的具体规则 | `codegraph-spec/docs/per-language/<lang>.md` |
| 跑反模式静态检测 | `node codegraph-spec/scripts/verify-spec.mjs src/` |
| 实测索引可达性 | `codegraph init && codegraph query "<符号名>"` |
| 规则迭代依据（为什么进/不进、实测证据） | `codegraph-spec/docs/CHANGELOG.md` |
