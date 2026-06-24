# CLAUDE.md

## 项目结构

```
.
├── CLAUDE.md                   ← 本文件（项目根，AI 必读）
├── .claude/                    ← Claude Code 会话配置（保留）
├── codegraph-main/             ← 上游 codegraph 源码参考（不要修改）
└── codegraph-spec/             ← 本项目的所有 spec 内容
    ├── docs/                   ← 规则文档（per-language/ + 主题）
    ├── scripts/                ← verify-spec.mjs / run-fixtures.mjs
    ├── __tests__/              ← spec-fixtures + per-rule-test
    ├── .github/workflows/      ← CI 配置
    ├── package.json
    └── README.md
```

## 必做

- public 函数参数 / 返回值显式类型注解
- 状态用 `enum`，不用 `type X = 'a' | 'b'`
- 函数 / 方法体 ≤ 50 行（拆分关键逻辑到命名 method）
- 路由用框架识别形式（`app.get/post` · `@GetMapping` · `r.Group()` · `<Route>`）
- 错误类型显式（`class XxxError extends Error`）
- **函数职责单一**（`login` / `logMetrics` / `sendWelcomeEmail` 各一函数，不混在 `loginAndLogAndEmailAndCache`）
- **依赖单向**（domain → application → infrastructure 三层，domain 不依赖 infrastructure）

## 校验流程（每次代码 / 规则改动后必跑）

> 校验四层：① 反模式静态扫描 → ② codegraph 索引可达性 → ③ subagent 复核 → ④ 备份与回滚。任一不过 → 修补或回滚。

### 第 1 层 · 静态反模式扫描

```bash
node codegraph-spec/scripts/verify-spec.mjs <改动目录>            # 人读报告
node codegraph-spec/scripts/verify-spec.mjs <改动目录> --format=json > /tmp/v.json   # 机器读
```

- 改动 ≥ 50 行或新增文件 → 必跑
- 必须 **0 error**；warning 可记录但不阻塞
- 命中反模式 → 直接修源码（不要加 IGNORE 注释绕开）

### 第 2 层 · codegraph 索引可达性

```bash
cd <临时目录> && codegraph init && codegraph index
codegraph query -p <临时目录> "<符号名>"           # 验证 definition 被索引
codegraph callers -p <临时目录> "<符号名>"        # 验证调用者边
codegraph callees -p <临时目录> "<符号名>"        # 验证被调用者边
```

- 改动函数签名 / 类名 / 路由 → 必跑（确认索引更新）
- 期望：`query` 命中 definition，`callers`/`callees` 反映代码中的实际调用
- 索引缺失或边错乱 → 检查是否触发必避规则 → 改源码

### 第 3 层 · subagent 复核（重要工作流）

> 改完不要在主上下文跑 —— **派 subagent 并行复核**，让主 agent 上下文干净。

| 触发条件 | subagent 任务 |
|---|---|
| 改 verify-spec.mjs 规则或 RULES 字典 | agent 跑 `--rules=<新规则>` 验证真假阳/阴 |
| 改 docs/06 / docs/per-language 文档 | agent 用 codegraph 跑文档里所有"必避"代码样本，确认违反版被检测到、修正版边建好 |
| 改 fixture（bad.<ext> / good.<ext>） | agent 用 `run-all.sh` 单条 fixture 跑 + 写一段到 SUMMARY.md |
| 新增 CB.* / CP.* / N.* 规则 | agent 写 fixture + 跑通 → 把"为什么进 CLAUDE.md"写进 SUMMARY.md |

派单示例：
```
Agent({ subagent_type: 'general-purpose',
  prompt: '跑 `node codegraph-spec/scripts/verify-spec.mjs codegraph-main/src` 并报告哪些 rule 的 violations 数变了' })
```

### 第 4 层 · 备份与回滚（脚本 / 规范不完善时）

> **先备份再改**，备份目录在 `codegraph-spec/.backup/`。

```bash
# 1. 备份当前关键文件
BACKUP=codegraph-spec/.backup/v<N>-<简短描述>   # 如 v0.10-add-ts-decorator-rule
mkdir -p "$BACKUP"
cp CLAUDE.md codegraph-spec/scripts/verify-spec.mjs codegraph-spec/scripts/run-fixtures.mjs "$BACKUP/"

# 2. 改源码 + 跑三层校验
# ... 修改 ...

# 3. 对比备份，确认变更符合预期
diff -r "$BACKUP" codegraph-spec/scripts/ codegraph-spec/docs/

# 4. 若校验失败 → 从备份恢复
cp "$BACKUP"/verify-spec.mjs codegraph-spec/scripts/verify-spec.mjs
```

**触发备份的场景**：
- 改 `verify-spec.mjs` 的 `RULES` 字典（增/删/改规则）
- 改 `run-fixtures.mjs` 的 fixture 发现 / 索引逻辑
- 改 `CLAUDE.md` 必做 / 必避 / 校验流程章节
- 改 `docs/06-anti-patterns.md` 或任何 per-language 规则文档

**不触发**：仅改 README / CHANGELOG / fixture 内容（fixture 是测试用例，错了直接重写）。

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

## 查询地图（遇到 X 查 Y）

| 场景 | 查 |
|---|---|
| 当前语言的具体规则 | `codegraph-spec/docs/per-language/<lang>.md` |
| 反模式详细例子（症状 / 根因 / 修复） | `codegraph-spec/docs/06-anti-patterns.md` |
| 跑反模式静态检测 | `node codegraph-spec/scripts/verify-spec.mjs src/` |
| 实测索引可达性 | `codegraph init && codegraph query "<符号名>"` |
| 踩到的边界案例 | `codegraph-spec/docs/07-borderline-cases.md` |
| 某条规则为什么进/不进 CLAUDE.md | `codegraph-spec/__tests__/spec-fixtures/per-rule-test/SUMMARY.md` |
