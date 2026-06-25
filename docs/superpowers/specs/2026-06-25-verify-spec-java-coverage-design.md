# v0.12 verify-spec.mjs Java 检测能力扩展 — 设计文档

**日期**：2026-06-25
**作者**：浮浮酱（猫娘工程师）
**状态**：待主人审阅
**关联 commit**：v0.11 之后

---

## 背景

code-rule-codegraph 项目的 `codegraph-spec/scripts/verify-spec.mjs` 是静态扫描脚本，检测 13 条 codegraph 反模式（v0.10 多语言改造）。当前规则 regex 主要面向 JS/TS，对 Java 支持有限。

主人指令：**通过对真实项目的搜索测试，完善 CLAUDE.md 规则和 spec**。

## 动机（实测驱动）

基于对 `/Users/soap/Documents/code/JavaProject/myuProject/myuu-audit-agent_副本`（527 Java 文件，codegraph 索引完整）的搜索 + 跑 verify-spec.mjs，发现 5 项系统盲区：

| # | 盲区 | 实证 |
|---|---|---|
| 1 | large-function 漏 Java | `randomSampling` 177 行 / `cutoffTestAutoSampling` 178 行 / `getVoucherFillPlan` 148 行 |
| 2 | utility-bucket 黑名单不含 `*Utils.java` | utils/ 目录 12+ 文件（ServiceCrudUtils 含业务 CRUD、MyFileUtils 15 方法）|
| 3 | 字段注入 @Autowired / @Resource | `AuditProjectCompanyWorkPaperSnapshotServiceImpl.java:50,53` |
| 4 | throw new RuntimeException | AuditProjectCompanyWorkPaperSnapshotServiceImpl.java 行 208-290 共 10+ 处；RefreshTokenService.java:157 等 |
| 5 | catch + log.* 单行吞错 | `SaxStyleConverter.java` 行 64/232/267/313/340/348 等 7+ 处 |

## 目标

扩展 verify-spec.mjs 让 Java 反模式可被自动检测（与 TS 同等覆盖）；同步更新 CLAUDE.md / java.md / 06-anti-patterns.md；通过实测验证（跑在 myuu-audit-agent 上）零回归 + 新增 ≥ 30 findings。

## 非目标

- 不重写 verify-spec.mjs 为 AST 解析（短中期 ROI 低）
- 不加 per-rule fixture 测试（v0.13+ 后续 PR 处理）
- 不改 codegraph-main 上游（本项目只改 spec + 工具）
- 不引入新 npm 依赖

---

## 设计 §1：架构概览

```
代码改动文件                          文档改动文件                          验证
──────────────────────         ──────────────────────────────          ──────
verify-spec.mjs  +145 行  ←→  docs/per-language/java.md (主阵)   ←→  跑 verify-spec.mjs
  ├─ large-function:Java          ├─ §JAVA.11-16 六条新/扩展规则        on myuu-audit-agent
  ├─ utility-bucket:Java          ├─ §大型方法案例
  ├─ field-injection (新)         ├─ §字段注入案例
  ├─ generic-exception (新)       ├─ §utils 桶案例
  ├─ error-swallow:log-only       ├─ §throw RuntimeException 案例
  └─ giant-class (新)             └─ §巨型类案例
                                  docs/06-anti-patterns.md
CLAUDE.md (主表 +9 行)            ├─ A6/A7/A8 加 Java 版反例
                                  └─ 
                                  CHANGELOG.md
                                  └─ v0.12 条目
```

**关键决策**：
- CLAUDE.md 作主索引（保持 170 行紧凑）
- java.md 实测章节标到 myuu-audit-agent 真实文件，便于后人查证
- verify-spec.mjs 5+1 项变更保持单一职责
- CHANGELOG 复用 v0.10/v0.11 风格（问题→改动→验证→已知局限）

---

## 设计 §2：CLAUDE.md 改动

3 处插入引用块（每处 ~3 行）：

### 插入 A：§6 反模式速查 A6 后
> **Java 版**：方法签名 `modifier returnType methodName(...)` 同样适用。实证 myuu-audit-agent 中 `randomSampling` 177 行。详见 [java.md §JAVA.11](codegraph-spec/docs/per-language/java.md#java11方法体--50-行)。

### 插入 B：§6 A7 错误吞掉后
> **Java 版**：单行 `} catch (Exception e) { log.debug(...); }` 是 Spring 项目吞错高频模式。`throw new RuntimeException(msg)` 替代自定义异常类。详见 [java.md §JAVA.6/§JAVA.14/§JAVA.15](codegraph-spec/docs/per-language/java.md)。

### 插入 C：§6 A8 utils 桶后
> **Java 版**：文件名 `*Utils.java` / `*Util.java` / `*Helper.java` 同样违反。Spring 项目按业务域拆 `accounts/` `audit/` `reconciliation/`。详见 [java.md §JAVA.13](codegraph-spec/docs/per-language/java.md#java13utilsjava--utiljava--helperjava-是反模式)。

---

## 设计 §3：java.md 主改动（核心：JAVA.11-16）

### JAVA.11 方法体 ≤ 50 行

**实证**（AuditProjectCompanyVoucherSamplingServiceImpl.java）：
| 行数 | 方法 |
|---|---|
| 177 | `randomSampling` :210 |
| 178 | `cutoffTestAutoSampling` :509 |
| 148 | `getVoucherFillPlan` :789 |

### JAVA.12 禁止字段注入

**实证**：`AuditProjectCompanyWorkPaperSnapshotServiceImpl.java:50,53` `@Resource` + `@Autowired` 字段注入。构造器注入 + `private final` 才能建 type_of 边。

### JAVA.13 *Utils.java / *Util.java / *Helper.java 是反模式

**实证**：
| 方法数 | 类 | 文件 |
|---|---|---|
| 15 | `MyFileUtils` | MyFileUtils.java |
| 5 | `DataConvertUtils` | DataConvertUtils.java |
| 2 | `ServiceCrudUtils`（含业务 CRUD）| ServiceCrudUtils.java |

按业务域拆 `accounts/` `audit/` `reconciliation/` `excel/` `auth/` — 每个域内 Converter/Validator/Loader。

### JAVA.14 禁止 throw new RuntimeException

**实证**：AuditProjectCompanyWorkPaperSnapshotServiceImpl.java:208-290 至少 10 处；RefreshTokenService.java:157、EasyExcelUtils.java:93 等。改用业务异常类（`IllegalPathException` / `CryptoException` 等）。

### JAVA.15 catch + log 是吞错

**判定**：单行 `} catch (Exception e) { log.debug(...); }` 或多行（catch 在一行、log 在下一行）= 吞错。**实证**：`SaxStyleConverter.java:64,232,267,313,340,348`。

### JAVA.16 类体 ≤ 500 行（巨型类）

**实证**（service/impl/）：
| 行数 | 类 |
|---|---|
| 988 | AuditProjectCompanyVoucherSamplingServiceImpl |
| 697 | AuditProjectCompanyServiceImpl |
| 671 | AgingAnalysisServiceImpl |
| 666 | AuditProjectCompanyWorkPaperSnapshotServiceImpl |
| 655 | AccountVoucherTableServiceImpl |
| 565 | AuditProjectCompanySubjectDetailServiceImpl |
| 543 | MinioFileServiceImpl |
| 538 | ReconciliationServiceImpl |
| 501 | AccountSubjectTableServiceImpl |

**与 JAVA.11 关系**：F.1 (≤ 50 行/方法) + JAVA.16 (≤ 500 行/类) 双层约束。先类后方法 — 巨型类几乎必然含巨型方法。

### FAQ 增量

```markdown
**Q: 已有 `*Utils.java` 如何渐进重构？**
A: 1) 加 `@Deprecated` + Javadoc 指向新位置；2) 新代码走 domain-specific 路径；3) 每季度审计 grep -r `*Utils.java` 削减存量。
```

---

## 设计 §4：06-anti-patterns.md 改动

A6/A7/A8 表格后各增一段 "Java 版" 引用块（每段 ~3-5 行），引用 java.md。

---

## 设计 §5：verify-spec.mjs 改动（5+1 项）

### 变更 1：RULE_LANGS['large-function'] 扩 Java
```js
'large-function': [...JS_TS_EXTS, '.java'],
```

### 变更 2：large-function check 加 Java 分支
```js
const javaMethodRegex = /^\s*(?:@\w+(?:\([^)]*\))?\s+)*(public|private|protected)\s+(?:static\s+)?[\w<>,\[\]\s]+\s+(\w+)\s*\(/;
// 按 langOf(filePath) 分发；原 functionRegex 仍负责 JS/TS
```

### 变更 3 (修复 utility-bucket regex bug)
原 regex `/^(.+\.)?(Utils|Util|Helper)\.java$/i` 永远 0 匹配（贪婪前缀 + 后缀 .java 双重冲突）。改用 endsWith 模式：
```js
if (langOf(filePath) === 'java') {
  if (name.endsWith('utils.java') || name.endsWith('util.java') || name.endsWith('helper.java')) {
    findings.push({...});
  }
}
```

### 变更 4 (修正 field-injection 排除 final)
```js
'field-injection': {
  severity: 'warning',
  check(filePath, content, lines) {
    if (langOf(filePath) !== 'java') return [];
    const findings = [];
    lines.forEach((line, i) => {
      const isAnn = /^\s*@(Autowired|Resource|Inject)\s*$/.test(line);
      const isAnnInline = /^\s*@(Autowired|Resource|Inject)\s+(private|protected)\s+(?!final\s)/.test(line);
      if (isAnn || isAnnInline) {
        const next = lines[i+1] || '';
        const fieldIsNonFinal = /^\s*(?:private|protected)\s+(?!final\s)/.test(next);
        const sameLineField = /(private|protected)\s+(?!final\s)/.test(line);
        if (fieldIsNonFinal || sameLineField) {
          findings.push({...});
        }
      }
    });
    return findings;
  },
}
```

### 变更 5 (修正 error-swallow 多行 catch+log)
原 regex 仅单行。增加多行分支：
```js
// 单行 catch+log
if (/\bcatch\s*\([^)]*\)\s*\{\s*log\.(debug|info|warn|error)\s*\([^;]*\)\s*;?\s*\}/.test(line)) {...}
// 多行 catch+log（catch 在一行，log 在下一行）
if (/\bcatch\s*\([^)]*\)\s*\{\s*$/.test(line) && /^\s*log\.(debug|info|warn|error)\s*\(/.test(next)) {...}
```

### 变更 6 (新增 giant-class 规则)
```js
'giant-class': {
  severity: 'warning',
  check(filePath, content, lines) {
    if (langOf(filePath) !== 'java') return [];
    const findings = [];
    const classRegex = /^\s*(?:@\w+(?:\([^)]*\))?\s+)*(?:public\s+)?(?:abstract\s+)?(?:final\s+)?class\s+(\w+)/;
    let classStart = -1, className = '', depth = 0;
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(classRegex);
      if (m && classStart < 0) {
        className = m[1];
        classStart = i;
        depth = (lines[i].match(/\{/g) || []).length - (lines[i].match(/\}/g) || []).length;
        if (depth <= 0) { classStart = -1; depth = 0; }
        continue;
      }
      if (classStart >= 0) {
        depth += (lines[i].match(/\{/g) || []).length;
        depth -= (lines[i].match(/\}/g) || []).length;
        if (depth <= 0) {
          const len = i - classStart + 1;
          if (len > 500) {
            findings.push({
              line: classStart + 1, column: 1,
              text: `${className}: ${len} lines`,
              rule: 'giant-class',
              message: `类 ${className} ${len} 行 > 500 行限制 — 按职责拆分多个 Service`,
              severity: 'warning',
            });
          }
          classStart = -1;
        }
      }
    }
    return findings;
  },
}
```

### 变更 7：enabledRules 默认列表加 3 项
```js
const enabledRules = args.rules || [
  ..., 'field-injection', 'generic-exception', 'giant-class',  // NEW v0.12
];
```

**总增**：~145 行

---

## 设计 §6：验证策略

### Step 1: 跑 verify-spec.mjs on myuu-audit-agent
```bash
node codegraph-spec/scripts/verify-spec.mjs \
  /Users/soap/Documents/code/JavaProject/myuProject/myuu-audit-agent_副本/src/main/java \
  --format=json > /tmp/v.json
```

### 预期新增 findings

| 规则 | 触发数 | 文件示例 |
|---|---|---|
| large-function (Java) | 3+ | AuditProjectCompanyVoucherSamplingServiceImpl.java |
| utility-bucket (Java) | 16 | utils/ + 全工程 *Utils/Util/Helper |
| field-injection | 1-2 | WorkPaperSnapshotServiceImpl |
| generic-exception | 10+ | WorkPaperSnapshotServiceImpl 等 |
| error-swallow (单行+多行) | 7+ | SaxStyleConverter 等 |
| giant-class (新) | 9 | 9 个 ServiceImpl > 500 行 |

### Step 2: 回归测试
```bash
node codegraph-spec/scripts/verify-spec.mjs codegraph-main/src --format=json | jq '.summary.totalFindings'
# 预期：基线 105（与改动前一致）
```

### Step 3: codegraph 索引可达性
```bash
codegraph --project /Users/soap/Documents/code/JavaProject/myuProject/myuu-audit-agent_副本 \
  query "randomSampling"          # 命中 definition
codegraph --project ... callees "randomSampling"  # 看方法体是否完整
```

---

## 设计 §7：CHANGELOG.md v0.12 条目

```markdown
## v0.12 — 2026-06-25

### verify-spec.mjs Java 实证驱动扩展（6 项规则增量）

**问题**：v0.10 多语言改造时 `large-function` 限定为 JS/TS regex。实证扫描 myuu-audit-agent (527 Java 文件) 发现 5 项系统盲区（巨型方法字段、字段注入、RuntimeException 滥用、*Utils.java 命名、catch+log 模式）+ 1 项遗漏（巨型类 9 个 ServiceImpl > 500 行）。

**改动** (~145 行增量, 0 改动现有 13 规则)：
1. **large-function**: regex 扩 Java 方法签名
2. **utility-bucket**: 修复 regex bug（`endsWith` 替代贪婪前缀）+ Java 后缀扩展
3. **field-injection** (新): @Autowired / @Resource 字段注入检测, 排除 final
4. **generic-exception** (新): throw new RuntimeException / Exception 检测
5. **error-swallow**: 扩展单行 + 多行 catch+log.*
6. **giant-class** (新): Java 类体 > 500 行检测

**文档**:
- docs/per-language/java.md: 增 JAVA.11-16 六条规则 + 实证章节
- docs/06-anti-patterns.md: A6/A7/A8 加 Java 版反例
- CLAUDE.md: A6/A7/A8 后增 Java 引用块（保持紧凑）

**验证**: 跑 verify-spec.mjs on myuu-audit-agent/src/main/java — 预期 ≥ 30 新 findings; codegraph-main 回归测试 totalFindings = 105（不变）

**已知局限** (与 v0.10 风格一致):
- utility-bucket Java 模式用 endsWith 实现; 不检测 `utils/` 目录组织 (建议同时审计包结构)
- field-injection 排除 `private final` 但仍可能误报 `@Autowired(required=false)` 等可选依赖
- giant-class 用 brace 配对启发式, 不识别内部类嵌套 (内嵌类行数会计入外层); record class 同样不识别
- large-function Java regex 不能识别 record 的 compact constructor、default 方法、private interface method
- error-swallow 多行 catch 仅检测 "catch 在一行 + log 在下一行", 3+ 行复杂 catch 仍漏报
- generic-exception 不检测受检异常 `throws Exception` (影响小)
- 新增 3 规则 + 1 扩展均为 warning severity, 不阻塞 commit
```

---

## 改动清单汇总

| 文件 | 类型 | 增量 |
|---|---|---|
| `codegraph-spec/scripts/verify-spec.mjs` | 代码 | +145 行 |
| `codegraph-spec/docs/per-language/java.md` | 文档 | +150 行 |
| `codegraph-spec/docs/06-anti-patterns.md` | 文档 | +12 行 |
| `codegraph-spec/docs/CHANGELOG.md` | 文档 | +50 行 |
| `CLAUDE.md` | 文档 | +9 行 |
| **总计** | — | **~365 行** |

---

## 已知局限（设计层面）

- **regex 启发式限制**：brace 配对在多行字符串/template literal 内可能误算；Java 的 lambda 体也参与计数
- **不重写为 AST 解析**：v0.10 决定用 regex 简化；AST 解析适合 v0.13+ 当规则增多时再考虑
- **language-specific 反模式不完整**：Go/Rust/Swift/Kotlin/Dart/C++/PHP/Ruby 仍仅语言无关规则（v0.10 已知问题）

---

## 实施计划（writing-plans skill 后续）

待主人批准后，由 writing-plans 技能产出：
1. verify-spec.mjs 6 项变更的代码 diff
2. 各文档插入内容
3. 验证脚本（跑 myuu-audit-agent + codegraph-main 回归）
4. CHANGELOG 提交
