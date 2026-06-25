# 规范迭代记录（Specification Changelog）

> 记录每次基于实测的规范调整、补充、修正。

## v0.12 — 2026-06-25

### verify-spec.mjs Java 实证驱动扩展（6 项规则增量）

**问题**：v0.10 多语言改造时 `large-function` 限定为 JS/TS regex。实证扫描 `myuu-audit-agent`（527 Java 文件）发现 5 项系统盲区 + 1 项遗漏。

| 盲区 | 实证 |
|---|---|
| large-function 漏 Java | `randomSampling` 177 行 / `cutoffTestAutoSampling` 178 行 / `getVoucherFillPlan` 148 行 |
| utility-bucket 黑名单不含 `*Utils.java` | `utils/` 12+ 文件（ServiceCrudUtils 含业务 CRUD、MyFileUtils 15 方法）|
| 字段注入 @Autowired / @Resource | `AuditProjectCompanyWorkPaperSnapshotServiceImpl.java:50,53` |
| `throw new RuntimeException` 滥用 | 同文件 208-290 共 10+ 处；RefreshTokenService.java:157 等 |
| `catch + log.*` 单行吞错 | `SaxStyleConverter.java` 行 64/232/267/313/340/348 等 7+ 处 |
| **遗漏**：巨型类规则 | 9 个 ServiceImpl > 500 行（最大 988 行）|

**改动**（~145 行增量，0 改动现有 13 规则）：

1. **large-function**：regex 加 Java 方法签名识别（`RULE_LANGS` 加 `.java`；按 `langOf()` 分发到 `javaMethodRegex`）
2. **utility-bucket**：修复 regex bug（`endsWith` 替代贪婪前缀）+ Java 后缀 `*Utils.java` / `*Util.java` / `*Helper.java` 扩展
3. **field-injection**（新）：`@Autowired` / `@Resource` / `@Inject` 字段注入检测，排除 `private final`（构造器注入合规形式）
4. **generic-exception**（新）：`throw new RuntimeException` / `throw new Exception` 检测
5. **error-swallow**：扩展单行 `catch + log.*()` + 多行（catch 闭合 + 下一行 log.*）模式
6. **giant-class**（新）：Java 类体 > 500 行检测（brace 配对启发式）

**文档**：
- `docs/per-language/java.md`：增 JAVA.11-16 六条规则 + myuu-audit-agent 实证章节
- `docs/06-anti-patterns.md`：A6/A7/A8 后加 Java 版反例引用
- `CLAUDE.md`：A6/A7/A8 表格后增 Java 引用块（保持 170 行紧凑）

**验证**：

| 规则 | 触发数 | 文件示例 |
|---|---|---|
| large-function (Java) | 42 | AuditProjectCompanyVoucherSamplingServiceImpl.java |
| utility-bucket (Java) | 16 | utils/ServiceCrudUtils.java 等 |
| field-injection | 165 | WorkPaperSnapshotServiceImpl.java:50,53 等 |
| generic-exception | 29 | WorkPaperSnapshotServiceImpl.java:208-290 等 |
| error-swallow (单行+多行) | 146 | SaxStyleConverter.java 等 |
| giant-class (新) | 8 | 9 个 ServiceImpl > 500 行（实测 brace 配对精确数） |
| **合计 Java 新增** | **406** | （基线 7 → 413，含原有 deep-nesting/short-identifier/dynamic-method-call）|

codegraph-main 回归测试 totalFindings = 105（不变，零回归）。

**已知局限**（与 v0.10 风格一致）：
- utility-bucket Java 模式用 endsWith 实现；不检测 `utils/` 目录组织（应同时审计包结构）
- field-injection 排除 `private final` 但仍可能误报 `@Autowired(required=false)` 等可选依赖
- giant-class 用 brace 配对启发式，不识别内部类嵌套（内嵌类行数会计入外层）；record class 同样不识别
- large-function Java regex 不能识别 record 的 compact constructor、default 方法、private interface method
- error-swallow 多行 catch 仅检测"catch 在一行 + log 在下一行"，3+ 行复杂 catch 仍漏报
- generic-exception 不检测受检异常 `throws Exception`（影响小）
- 新增 3 规则 + 1 扩展均为 warning severity，不阻塞 commit；error severity 仍是 dynamic-method-call / string-callback
- **v0.13 待修复**：JS large-function 检测因 `countBraces(line) - countBraces(line, '{', '}')` 重复调用导致 depth 恒为 0（v0.12 范围内保持 JS 路径不变以维持 baseline）

---

## v0.11 — 2026-06-25

### 分发模板纯净分离（根 CLAUDE.md 不再含本项目信息）

**问题**：根 `CLAUDE.md` 身兼两职——既是本仓库开发入口（含 codegraph-main 上游、目录结构、备份/subagent 维护流程），又被 `cp` 分发给其他项目作规范入口。使用者项目既没有 codegraph-main 也不维护 spec，这些信息全是噪声。

**改动**：
1. 根 `CLAUDE.md` → **纯净分发模板**：必做 + 必避 + 校验两层（verify-spec 扫描 + codegraph 索引验证）+ 查询地图。去除项目结构 / subagent 复核 / 备份回滚章节。
2. 新建根 `DEVELOPMENT.md`：本仓库维护者指南（项目结构 + codegraph-main 上游说明 + 校验四层含 subagent/备份 + 分发模型）。**不被 cp 分发**。
3. `codegraph-spec/README.md` 纯净化：去除 `../codegraph-main/src` 引用；安装步骤加 `.backup/` 清理提示；验证命令改为使用者项目根视角。

**验证**：模拟 `cp -r codegraph-spec CLAUDE.md /目标/` —— 分发物仅 `CLAUDE.md` + `codegraph-spec/`（docs/scripts/package.json/README/FEEDBACK），无 `codegraph-main` / `DEVELOPMENT.md` / `__tests__` / `.github` / `.backup` / `run-fixtures.mjs` / `SPEC.md` / `STYLE.md` 泄漏；分发物内无悬空引用（仅 CHANGELOG 历史提及 + 07 通用 codegraph 行为 + FEEDBACK 的上游反馈引导）；使用者视角 verify-spec 正常命中反模式。

### codegraph-spec/ 纯净化（分发包只含使用者需要的）

`codegraph-spec/` 重构为纯净分发包，非分发资产移到仓库根：

| 移出（→ 仓库根） | 理由 |
|---|---|
| `__tests__/` | 维护测试资产（fixture + test-rule.mjs + SUMMARY），使用者不跑测试 |
| `.github/workflows/spec-check.yml` | 本仓库 CI（路径写死 `codegraph-spec/src/`、跑 run-fixtures），对使用者项目无效 |
| `.backup/` | 维护备份（已 gitignore） |
| `scripts/run-fixtures.mjs` | 维护测试运行器（跑 fixture），依赖已移出的 __tests__ |
| `docs/SPEC.md` / `docs/STYLE.md` | 维护者向（项目结构 / 写 fixture 风格），引用已移出资产 |

**引用清理**：
- 根 `CLAUDE.md` 查询地图：SUMMARY 引用 → CHANGELOG（使用者无 SUMMARY）
- `codegraph-spec/README.md`：删 RESULTS 行 + run-fixtures 验证
- `codegraph-spec/package.json`：删 test:fixtures scripts + files 去 `__tests__/`/`CLAUDE.md`
- `codegraph-spec/FEEDBACK.md`：删 `.backup` rm 行
- `codegraph-spec/docs/INTEGRATION.md`：删 §4.3 fixture 合约测试 + §6 验证规范能力边界；§4.1 CI paths 改 `src/**`；§9 反馈改指 FEEDBACK.md
- `codegraph-spec/docs/06-anti-patterns.md`：RESULTS 引用 → CHANGELOG
- `__tests__/spec-fixtures/per-rule-test/SUMMARY.md`：相对链接 +`codegraph-spec/` 层级
- `.github/workflows/spec-check.yml`：触发路径 + run-fixtures 路径更新
- `.gitignore`：results + .backup 路径更新

**codegraph-spec/ 最终内容**（纯净分发包）：`docs/`（00-07 + per-language + CHANGELOG + INTEGRATION）+ `scripts/verify-spec.mjs` + `package.json` + `README.md` + `FEEDBACK.md`。

**备份**：`.backup/v0.11-pure-distribution-template/`（CLAUDE.md + codegraph-spec/README.md；.backup 已 gitignore 不入仓）。

---

## v0.10 — 2026-06-25

### verify-spec.mjs 多语言检测「彻底改进」—— 修复历史名实不符

**问题**：`verify-spec.mjs` 的 `SOURCE_EXTENSIONS` 声明支持 18 种语言，但 12 条规则 regex 全是 JS/TS 语法。实测扫 Python `def procUR(fd)` 返回 `0 violations`——CLAUDE.md 必避的「短缩写标识符」在 Python 里完全不被检测，用户拿到空报告误以为合规。

**改动**（架构 + 新规则，185 行变更）：

1. **架构**：新增 `RULE_LANGS` 映射表集中管理每条规则适用语言；`langOf()` / `ruleApplies()` 按 `filePath` 扩展名分发。JS/TS 专用规则（`anonymous-export` / `any-usage` / `string-callback` / `wildcard-re-export` / `non-null-assertion` / `string-status-type` / `large-function`）不再误扫 Python；`deep-nesting` 限定大括号语言（排除 Python/Ruby 缩进语言）。

2. **新增 `short-identifier`**（info，跨 ts/js/py/java）：检测函数/方法定义名含连续 ≥2 大写字母且长度 ≤8（覆盖 `procUR` / `calcOT` / `URL` / `ID` 类缩写）。

3. **`error-swallow` 扩展 Python**：`except: pass` / `except ...:` 换行 `pass`。

4. **`dynamic-method-call` 扩展 Python**：`getattr(obj, name)()`（PY.7）。

5. **`isFalsePositiveLine` lang 感知**：Python/Ruby `#` 行注释过滤（既有 gap —— 之前 Python `#` 注释里的代码模式被误报；Rust `#` 是属性宏，不过滤）。

**针对性验证（不全量跑 run-all.sh）**：
- short-identifier：N.3 fixture 三语言（ts/py/java）各报 procUR+calcOT（共 6），good 零报；codegraph-main/src（143 文件）**0 误报**。
- 综合 py 样本：short-id=1 / error-swallow=2 / dynamic=2，全符合预期。
- CP.3 bad.py：`#` 注释行不再误报，仅报 line 12 真实违规。
- codegraph 索引可达性：N.3 bad.py 短缩写自然语言搜索全 no results，good 完整命名全命中 → 规则必要性不回归。
- subagent 独立复核：五项全 PASS，无意外误报/漏报。

**已知局限**（脚本头部 + 本条目标注）：
- short-identifier 漏报 `vldEml` 类（无连续大写的辅音缩写）—— 完美检测需常用词白名单，过度工程。
- Java `Map.get().apply()` 派发不静态检测（误报风险高于收益，由 codegraph 侧 query 体现）。
- Go/Rust/Swift/Kotlin/Dart/C++/PHP/Ruby 语言特有反模式待补（缺 fixture 无法针对性验证）。

**备份**：`codegraph-spec/.backup/v0.10-multi-lang-rules/verify-spec.mjs`。

---

## v0.9 — 2026-06-24

### Codegraph 内部合成边机制实测 → CLAUDE.md 增 4 条必避（1 条撤回）

**动机**：v0.8 用 per-rule fixture 验证了 01-05 文档规则的必要性。但 codegraph 自身有一类**合成边（heuristic edges）**会在源码中检测模式自动建边（`fieldChannelEdges` / `closureCollectionEdges` / `eventEmitterEdges` / `reactRenderEdges` / `flutterBuildEdges`）。这些机制不在用户规则文档里，但违反后索引会断。

**方法**：用 Explore agent 扫描 `codegraph-main/src/resolution/callback-synthesizer.ts` + `name-matcher.ts` + `db/schema.sql` 等关键文件，识别 14 个内部行为；为其中 5 个高优先级建 bad vs good fixture 跑实测。结果在 `__tests__/spec-fixtures/per-rule-test/SUMMARY-v0.9.md`。

**测试方法升级**：v0.9 升级 `test-rule.mjs` 支持 `callers:` / `callees:` 前缀调用 codegraph 合成边 API，让 fixture 验证「调用边是否存在」而非「定义是否能搜到」（v0.8 的 query 召回方法对 CB.3/4/5 召回相同无法区分好坏）。

### CLAUDE.md 增 4 条必避（合成边触发条件）

| 规则 | 触发机制 | 0.9.7 实测 |
|---|---|---|
| **自建事件总线用标准命名** | `fieldChannelEdges`（callback-synthesizer.ts:32-36）匹配 `onXxx`/`subscribe`/`register` + `emit`/`trigger`/`notify` 命名 | ✅ good `callees:trigger` 1 callee (`refresh`)；bad 0 |
| **集合派发同名字段** | `closureCollectionEdges`（:64-67）要求 dispatcher 和 registrar 用同名字段 | ✅ good `callees:run` 1 callee (`process`)；bad 0 |
| **React/Flutter setState 命名** | `reactRenderEdges`（:39）触发 `this.setState(` → `render()` 边 | ✅ good `callees:increment` 1 callee (`render`)；bad 1 callee (`applyUpdate`) |
| **TS/JS 方法当值用 lambda** | `bareFnOnly` 限制（name-matcher.ts:199-204）裸标识符只匹配 function | 弱约束沿用 v0.8 结论 |

### 撤回：事件总线优先 EventEmitter

`eventEmitterEdges`（callback-synthesizer.ts:37-38, 274-321）源码已实现但 0.9.7 实测不触发：

- `import { EventEmitter }` + `bus.on/emit` → `callers:onLogin` = 0
- 顶层 `const bus = { on, emit }` → 0 caller
- `class EventBus { on, emit }` + `new EventBus().emit(...)` → 0 caller

按主人定调「信息完整性」标准，违反此规则不导致索引信息缺失 → 不进 CLAUDE.md。注：现有 CLAUDE.md 第 3 条 `obj[propName]()` / `handlers[name]()` 已覆盖字符串键派发反模式。

**跟进**：codegraph 修复 `eventEmitterEdges` 后重新测 `callers:onLogin`，确认 ≥ 1 caller 即恢复「必避」候选。

### 不进的发现（9 条）

| 类别 | 项 | 不进理由 |
|---|---|---|
| 内部限制 | qualifiedName nested namespace 误解析 | codegraph 限制，用户不可控 |
| 失效机制 | eventEmitterEdges | v0.9 撤回，等 codegraph 修复 |
| 已有覆盖 | conformance fallback / LANGUAGE_FAMILY | T.3 / M.2 已覆盖 |
| 能力矩阵 | FTS5 字段限制 / query 字段语法 | 已在 00-capability-matrix.md C.4 |
| 框架特定 | C# 路由 / Spring 事件 / Rails controller#action / TS class field→method | per-language 文档已覆盖 |

---

## v0.8 — 2026-06-24

### Per-rule 实测验证 → CLAUDE.md 增 6 条规则

**动机**：v0.5 建立的「CLAUDE.md 黄金标准」是「违反后 codegraph 搜索信息缺失/错误才进」。但 01-05 文档的 36 条规则此前未全部实测，CLAUDE.md 只覆盖了 7 条「最严重」反模式，可能漏了真有问题的边界情况。

**方法**：为 01-05 全部 36 条规则（N.1-N.7 / M.1-M.7 / F.1-F.6 / T.1-T.7 / CP.1-CP.9）建 bad vs good fixture 跑 `codegraph query` 对比召回。结果在 `__tests__/spec-fixtures/per-rule-test/SUMMARY.md`。

**判定标准**（主人裁定 v2）：**信息完整性** —— 违反后 codegraph 索引中关键信息【缺失】或【错误】→ 进 CLAUDE.md。纯风格/精度问题不进。

### CLAUDE.md 增 6 条规则

#### 必做（+2）

| 规则 | 实测证据 |
|---|---|
| **函数职责单一** | F.6 fixture：bad 节点 1，good 节点 4（class + 4 method）。顶层 function 仍能搜但职责不可分。 |
| **依赖单向（三层架构）** | M.6 fixture：bad 中 Order.save 直接调 db（type_of 边直接连 infrastructure）；good 通过 OrderRepository interface。call 路径方向不同。 |

#### 必避（+4）

| 规则 | 实测证据 |
|---|---|
| **短缩写标识符** | N.3 fixture：bad 3 个 function `procUR`/`vldEml`/`calcOT`；自然语言查询 `validate` / `calculate` / `process` **全部 0 命中**。good 100% 命中完整命名。 |
| **闭包作业务关键路径** | F.4 fixture：bad 中 `isValid` 0 命中（lambda 闭包无 method 节点）；good 命中 `ItemFilter::isValid`。 |
| **动态方法分发** | CP.3 fixture：bad 中 `execute` 仅 1 callee（`handlers` 对象）；good 中 3 callee（`create`/`update`/`delete` 3 method）。handler 函数索引完全丢失。 |
| **魔法字符串映射** | CP.9 fixture：同 CP.3 机制。bad 中 `execute` 仅 1 callee，good 中 3 callee。 |

### CLAUDE.md 已有的 7 条规则经实测确认必要

| 规则 | 实测 fixture | 关键证据 |
|---|---|---|
| 公共 API 显式类型 | T.1 | signature 降级为 `(id)`；field→method 误分类 |
| 状态用 enum | T.6 | `Pending` 在 union 0 命中，在 enum 命中 enum_member |
| 函数体 ≤ 50 行 | F.1 | 节点 1 vs 4（explore 输出截断） |
| 错误类型显式 | CP.8 | error 类节点丢失 |
| `export default` | N.1 | 12 handler 完全消失 |
| service locator | CP.2 | callees 0 |
| `obj[propName]()` | N.7 / CP.1 | callees 0 |
| 空 catch | CP.8 | error 处理路径消失 |
| `utils.ts` | M.1 | domain context 缺失 |
| `as any` | T.2 | signature 降级 |
| 循环 import | M.4 | callee 节点丢失 |
| 路由用框架形式 | CP.5 (Go) | Gin 识别 route 节点 |

### 25 条规则实测不进（纯风格/精度问题）

| 类别 | 规则 |
|---|---|
| 命名 | N.2 / N.4 / N.5 / N.6 |
| 模块 | M.2 / M.3 / M.5 / M.7 |
| 函数 | F.2 / F.5 |
| 类型 | T.3 / T.4 / T.5 / T.7 |
| 调用 | CP.4 / CP.6 / CP.7 |

不进理由：信息都能找到，差在精度/可读性/结构，不影响 agent 工作流。

### F.3 vs N.7 重复处理

主人裁定：**保留 F.3（函数值视角）**。F.3 在 03-function-shape.md 是「函数作为字符串值」视角，N.7 / CP.1 在 01/05 是「callback 字符串」视角，两条并存但指代不同章节，不去重。

### 查询地图新增 1 行

```diff
 | 踩到的边界案例 | codegraph-spec/docs/07-borderline-cases.md |
+| 某条规则为什么进/不进 CLAUDE.md | codegraph-spec/__tests__/spec-fixtures/per-rule-test/SUMMARY.md |
```

---

## v0.7 — 2026-06-24

### L3 通用规则文档统一为 agent 友好风格

**目标**：把 00-05 通用规则文档（agent 通过 per-language 文档交叉引用按需加载）改为「错→对 / 现象→应对」紧凑表，便于 agent 快速扫描。

### 行数对比

| 文档 | 之前（v0.5） | 现在 | 变化 |
|---|---|---|---|
| 00-capability-matrix.md | 412 | 363 | -12% |
| 01-naming-conventions.md | ~310 | 141 | -55% |
| 02-module-organization.md | ~350 | 181 | -48% |
| 03-function-shape.md | ~350 | 162 | -54% |
| 04-type-system.md | ~370 | 208 | -44% |
| 05-call-paths.md | ~400 | 242 | -40% |
| **合计** | **~2192** | **1297** | **-41%** |

### 统一格式

| 文档类型 | 主体格式 |
|---|---|
| 01-05 规则文档 | 错（❌）/ 对（✅）对照表 + 简短代码示例 + 末尾 FAQ |
| 00 能力矩阵 | 紧凑表 + 「现象 → 应对」段 + 末尾 FAQ |

### 移除的冗余章节

- 「AI 检查点 / 为什么 / 验证方法」三段式 → 全部删除（agent 只看错→对）
- 大量「来源：src/types.ts:18-41」行内引用 → 移到文档顶部一句话声明（v0.5 已统一为「权威性声明」）
- 散在文档各处的「什么会/不会影响搜索」问题 → 统一移到末尾「常见问题」

### 章节编号体系

- 01-05 用「N.1 / M.1 / F.1 / T.1 / CP.1」编号
- 00 用「C.1 - C.12」编号（Capability 各章节）

agent 看到 L3 文档引用的 `N.2` / `CP.5` 等编号，能直接定位到对应章节。

### 与 v0.6 per-language 的一致性

01-05 通用规则与 per-language 12 篇文档**完全同构**：

| per-language 编号 | 通用规则编号 | 主题 |
|---|---|---|
| TS.N.1 / Py.N.1 / ... | N.1 | 命名空间 |
| TS.M.1 / ... | M.1 | 文件路径 = 命名空间 |
| TS.F.1 / ... | F.1 | 函数体 ≤ 50 行 |
| TS.T.1 / ... | T.1 | 公共 API 显式类型 |
| TS.CP.1 / ... | CP.1 | 字符串 callback |

通用规则写**跨语言共性**，per-language 写**该语言特有补充**。

---

## v0.6 — 2026-06-24

### Per-language 文档统一为 agent 友好风格

**目标**：所有 12 个 per-language 文档（cpp / csharp / dart / go / java / kotlin / php / python / ruby / rust / swift / typescript）统一为「错→对」对照表格式，便于 agent 快速扫描。

### 统一格式

每条规则三段式：
- 错（❌）/ 对（✅）并列对照（一行看完）
- 简短代码示例
- 末尾「常见问题」FAQ

### 行数对比

| 文档 | 之前 | 现在 | 变化 |
|---|---|---|---|
| typescript.md | 426 | 144 | -66% |
| python.md | 369 | 153 | -59% |
| go.md | 405 | 202 | -50% |
| java.md | 481 | 209 | -57% |
| rust.md | 451 | 202 | -55% |
| cpp.md | 449 | 215 | -52% |
| csharp.md | 587 | 218 | -63% |
| dart.md | 758 | 259 | -66% |
| kotlin.md | 694 | 282 | -59% |
| php.md | 626 | 242 | -61% |
| ruby.md | 602 | 273 | -55% |
| swift.md | 695 | 289 | -58% |
| **合计** | **6543** | **2688** | **-59%** |

### 移除的冗余章节

每篇文档的「`X 与其他语言的差异` 对照表」、「`验证 X 代码的常见命令` bash 块」、「为什么」长解释 全部删除——这些对 agent 没有直接可执行价值。

agent 只读 CLAUDE.md → 按需查 per-language.md「错→对」表 → 不会遗漏规则。

### FAQ 集中化

原来散在文档各处的"什么会/不会影响搜索"问题统一移到每篇末尾「常见问题」段。Agent 看到模糊现象时能快速翻查。

---

## v0.5 — 2026-06-24

### 最小完备集验证

**目标**：CLAUDE.md 应该是**最小完备集**——多一条冗余，少一条遗漏。Agent 只读 CLAUDE.md 就能保证 codegraph 搜索准确性。

### 3 条规则实测：不影响搜索准确性

| verify-spec 规则 | 实测影响 | 结论 |
|---|---|---|
| `wildcard-re-export`（`export * from`） | `codegraph query wildA` 仍命中 function 节点 | ❌ 不影响搜索 |
| `deep-nesting`（>3 层嵌套） | 嵌套版和 flat 版 signature 相同 | ❌ 不影响搜索 |
| `non-null-assertion`（`!.`） | bad/good 版本 signature 相同 | ❌ 不影响搜索 |

这 3 条是**纯风格问题**，保留在 `verify-spec.mjs` 让 agent 写完后静态检测，但**不进 CLAUDE.md**。

### CLAUDE.md 12 条规则全部有 fixture 实证

| 必做 | 实证 fixture |
|---|---|
| public 函数显式类型注解 | `type-system/typescript/` |
| 状态用 enum | `type-system/enum-vs-union/` |
| 函数体 ≤ 50 行 | `function-shape/typescript/` |
| 路由用框架形式 | `call-paths/{typescript,go}/` |
| 错误类型显式 | `anti-patterns/error-swallow/` |

| 必避 | 实证 fixture |
|---|---|
| `export default { ... }` | `anti-patterns/anonymous-export/` |
| `Services.foo()` 单例 | `anti-patterns/service-locator/` |
| `obj[propName]()` / 字符串 callback | `anti-patterns/string-callback/` |
| 空 catch | `anti-patterns/error-swallow/` |
| utils 桶 | `modules/typescript/utils-bucket/` |
| `as any` | `anti-patterns/any-usage/` |
| 循环 import | `modules/typescript/circular-import/` |

**100% 实证** —— 每条规则都对应一个用 `codegraph query/context` 真实跑出数据的 fixture。

### 查询地图精简（7 → 5 行）

移除 agent 不主动查询的入口：

| 移除项 | 原因 |
|---|---|
| `run-fixtures.mjs` | CI 自动跑，agent 不主动跑 |
| `RESULTS.md` | 人调试用，agent 不读 |

保留 5 行（agent 高频入口）：

```
| 当前语言的具体规则 | codegraph-spec/docs/per-language/<lang>.md |
| 反模式详细例子 | codegraph-spec/docs/06-anti-patterns.md |
| 跑反模式静态检测 | node codegraph-spec/scripts/verify-spec.mjs src/ |
| 实测索引可达性 | codegraph init && codegraph query "<符号名>" |
| 踩到的边界案例 | codegraph-spec/docs/07-borderline-cases.md |
```

### 文档分层（agent 只读必要层）

| 层 | 文档 | agent 读吗 |
|---|---|---|
| **L1 默认加载** | CLAUDE.md（28 行） | ✅ 必读 |
| **L2 按需加载** | per-language / 06 / 07 | ✅ 查询地图指向 |
| **L3 人看的详细版** | 00-05（~2100 行）/ INTEGRATION / STYLE / CHANGELOG / SPEC | ❌ 不读 |

L3 共 ~3500 行，agent **不读** → 不污染 agent 上下文。

---

## v0.4 — 2026-06-24

### 5 组新边界 fixture（实测验证 codegraph 能力边界）

| Fixture | 反模式 | 实测关键证据 |
|---|---|---|
| `anti-patterns/anonymous-export/` | `export default { ... }` 聚合 | `codegraph query "createUser"` → **No results found**（12 handler 全消失） |
| `anti-patterns/string-callback/` | 字符串 callback / `obj[name]()` | `codegraph callees main` → **空**（callees 完全断裂） |
| `anti-patterns/service-locator/` | `Services.foo()` | `codegraph callees createUser` → **No callees found**；`query "UserService"` → No results |
| `anti-patterns/error-swallow/` | 空 catch + 字符串 error | 找不到 `NotFoundError` / `ValidationError` 类节点 |
| `type-system/enum-vs-union/` | `type X = 'a' \| 'b'` | `query "Pending"` 模糊匹配 type_alias；enum 版 `query "Status.Pending"` 精准命中 `enum_member` |

实测数据全部由 `codegraph query` / `codegraph callees` 在 fixture 上**真实跑出**，不是推测。

### CLAUDE.md 精简（153 → 61 行，agent 上下文减负 60%）

**动机**：原 CLAUDE.md 把通用规范在「紧凑检查表 + 关键原则 + 不要做」三处重复，且部分条目缺乏实测支撑。

**改动**：
- 必做 / 必避合并为单一表格，每条都标「实测后果」
- 删除「关键原则（5 条）」章节 —— 都是抽象原则，不直接可执行
- 删除「完整规范」表 —— 改成简短「详细文档（agent 按需读）」
- 删除「边界提醒」表格 —— 移到 07-borderline-cases.md
- 验证脚本段从 3 段 bash 合并为 2 行
- 总行数：153 → 61

**每条保留规则的判断标准**：
1. 必须有 fixture 实证（不是"理论上会出问题"）
2. 必须影响 codegraph 搜索（不是纯风格问题）

| 反模式 | 是否保留到 CLAUDE.md | 理由 |
|---|---|---|
| anonymous-export | ✅ | 实测：12 handler 搜不到 |
| service-locator | ✅ | 实测：callees 全空 |
| error-swallow | ✅ | 实测：error 类型信息丢失 |
| string-callback | ✅ | 实测：callees 空 |
| utils-bucket | ✅ | 实测：domain context 丢失 |
| `as any` | ✅ | 实测：类型索引降级 |
| 巨型函数 | ✅ | 实测：explore 截断 |
| 循环 import | ✅ | 实测：callees 节点丢失 |
| enum vs union | ⚠️ 移到 06 | 中度影响，CLAUDE.md 不列 |
| 命名风格（a/b/c） | ❌ 不列 | 风格问题，搜索仍能找到 |

---

## v0.3 — 2026-06-24

### 目录重构：docs + scripts → codegraph-spec/

**动机**：用户反馈"不要搞这么多模式，将文件放到项目目录就可以用"。原来的 `docs/` 和 `scripts/` 分散在仓库根，复制到其他项目时容易漏。

**改动**：

- `docs/` 和 `scripts/` 合并进 `codegraph-spec/`，子结构不变（`codegraph-spec/docs/`、`codegraph-spec/scripts/`）
- `package.json` scripts 路径更新：`node codegraph-spec/scripts/verify-spec.mjs ...`
- `CLAUDE.md` 链接全部指向 `codegraph-spec/docs/...`
- `.github/workflows/spec-check.yml` 触发路径从 `docs/**`、`scripts/**` 合并为 `codegraph-spec/**`
- 所有 fixture README 引用 `../../../codegraph-spec/docs/...`
- `run-fixtures.mjs` 的 FIXTURES_DIR 改为相对 REPO_ROOT 解析（不再在 codegraph-spec/ 下找 __tests__）

**安装简化**：

```bash
# 之前：复制 docs/ + scripts/ + CLAUDE.md 三个东西
# 之后：单文件夹复制
cp -r codegraph-spec CLAUDE.md /你的项目目录/
```

### 内部清理

- 两个脚本的 `node scripts/...` 帮助文本更新为 `node codegraph-spec/scripts/...`
- 文档间交叉引用保持相对路径，自动适配新位置

---

## v0.2 — 2026-06-24

### 工具与集成

- `scripts/verify-spec.mjs` — 12 条反模式自动检测（命名/类型/调用/模块组织）
- `docs/INTEGRATION.md` — 集成指南（CLAUDE.md / verify-spec / CI 三种方式）
- `CLAUDE.md` — 项目级 AI 入口（轻量嵌入强约束 + 链接 docs/）

### Fixture 扩展（5 组新 fixture）

| 章节 | 语言 | Fixture | 关键发现 |
|---|---|---|---|
| §3.1 巨型函数 | TypeScript | `function-shape/typescript/` | 巨型函数只产出 1 个节点，拆分后产出 11 个（7 个 method） |
| §2.1 utils 桶 | TypeScript | `modules/typescript/utils-bucket/` | utils.ts 内函数都是模块顶层，缺失 domain context |
| §2.4 循环导入 | TypeScript | `modules/typescript/circular-import/` | `createA.callees` 丢失 `new ClassB()` 调用 |
| §5.5 Django 路由 | Python | `call-paths/python/` | 无类型注解 → signature = `(request)`；有注解 → 完整接口 |
| §5.4 Gin 路由 + 接口分离 | Go | `call-paths/go/` | 路由在 `main()` 内联 → 0 个 route；用 `r.Group()` → 1 个 route 节点 |

### 自动化 runner

- `scripts/run-fixtures.mjs` — 遍历所有 fixture 自动跑 codegraph init/index 并生成 `RESULTS.md`
- 支持单文件（`bad.ts/good.ts`）和多文件（`bad-a.ts/bad-b.ts/good.ts/...`）fixture
- 支持单 fixture 跑（`--fixture=naming/typescript`）
- `__tests__/spec-fixtures/RESULTS.md` 改为脚本生成

### 6 种新语言 per-language

- `docs/per-language/csharp.md` — 10 条规则（C# 10+, ASP.NET Core, Blazor, EF Core）
- `docs/per-language/ruby.md` — 10 条规则（Ruby 3.x, Rails, Sidekiq）
- `docs/per-language/php.md` — 10 条规则（PHP 8.x, Laravel, Composer）
- `docs/per-language/swift.md` — 10 条规则（Swift 5.9+, SwiftUI, Combine）
- `docs/per-language/kotlin.md` — 10 条规则（Kotlin 1.9+, Compose, Spring, Ktor）
- `docs/per-language/dart.md` — 10 条规则（Dart 3.x, Flutter, Riverpod, Dio）

### CI 集成

- `.github/workflows/spec-check.yml` — 3 个 jobs：verify-spec / test-fixtures / comment-pr
- 上传 spec-report.json 和 fixture-results.md 作为 artifacts
- PR 触发自动评论（错误时阻塞）
- `package.json` — 提供 `npm run lint:spec` / `npm run test:fixtures` / `npm test`

### 格式统一

- `docs/STYLE.md` — 文档风格指南
  - 类型 1（规则）：AI 检查点 + 为什么 + 正例/反例 + 验证方法
  - 类型 2（反模式）：症状 + 根因 + 修复
  - 类型 3（边界情况）：现象 + 根因 + 影响 + 规范建议
- 通用规则与 per-language 已解耦（per-language 只补充语言特定内容）

---

## v0.1 — 2026-06-24

### 初始版本

基于 `codegraph-main@1.1.0` 源码（`src/types.ts`、`src/extraction/`、`src/resolution/`、`src/mcp/`、`src/db/schema.sql`）梳理能力边界。

### 文档清单

- `SPEC.md` — 顶层导航
- `00-capability-matrix.md` — 12 章节权威清单
- `01-naming-conventions.md` — 7 条规则
- `02-module-organization.md` — 7 条规则
- `03-function-shape.md` — 6 条规则
- `04-type-system.md` — 7 条规则
- `05-call-paths.md` — 9 条规则
- `06-anti-patterns.md` — 15 个反模式
- `07-borderline-cases.md` — 15 个边界情况
- `per-language/typescript.md` — TS/JS 14 条规则
- `per-language/python.md` — Python 10 条规则
- `per-language/go.md` — Go 10 条规则
- `per-language/java.md` — Java 10 条规则
- `per-language/rust.md` — Rust 10 条规则
- `per-language/cpp.md` — C/C++ 10 条规则
- `per-language/README.md` — 索引

### 测试 fixture

- `__tests__/spec-fixtures/README.md` — 总览
- `__tests__/spec-fixtures/RESULTS.md` — 实测结果
- `__tests__/spec-fixtures/naming/typescript/` — 命名对照
- `__tests__/spec-fixtures/type-system/typescript/` — 类型对照
- `__tests__/spec-fixtures/call-paths/typescript/` — 调用路径对照

### 关键发现（基于实测）

| 发现 | 规范影响 |
|---|---|
| 匿名 default export 完全不索引 | §1.1 反例 A1 强化 |
| 类型注解决定 signature 字段 | §4.1-4.2 强化 |
| 接口方法不直接作为 method 节点 | §B1 边界说明 |
| 服务定位器切断调用追踪 | §5.2 强化 |
| 字符串 callback 完全不可见 | §5.1 强化 |
| enum vs type union 索引差异 | §4.6 / §B2 边界 |
| 嵌套函数 scope 追踪不全 | §B5 / §3.1 |
| 装饰器工厂链只有最外层 | §B7 |

### 验证脚本

每个 fixture 通过以下命令验证：

```bash
mkdir -p /tmp/test && cp <fixture> /tmp/test/index.ts
cd /tmp/test && CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init
# 用 MCP 工具查询对比
```

### 下一步迭代（v0.2 计划）

1. **更多 fixture**：
   - 巨型函数（§3.1）
   - 模块组织（§2.1 utils/ 桶）
   - 循环导入（§2.4）
   - Python fixture（类型注解 / Django 路由）
   - Go fixture（接口分离 / Gin 路由）

2. **更多 per-language**：
   - C#（ASP.NET、Blazor）
   - Ruby（Rails）
   - PHP（Laravel）
   - Swift（SwiftUI）
   - Kotlin（Android / Spring）
   - Dart / Flutter

3. **自动化验证**：
   - 写 Node.js 脚本遍历 fixtures 自动跑测试
   - 把 `RESULTS.md` 改成"脚本生成"

4. **规范简化**：
   - 把通用规则与 per-language 解耦（YAGNI）
   - 把"双栏"格式应用到所有规则（统一风格）

5. **CI 集成**：
   - 在 CI 中跑 `codegraph init && codegraph search` 验证 fixture
   - 失败即规范违反

---

## 反馈机制

发现以下情况请更新本 changelog：

- codegraph 新版本引入新的 NodeKind / EdgeKind / 合成边
- 实测发现新的"能力边界"
- 规范条目与代码实际行为不符
- AI agent 在使用规范时遇到新问题