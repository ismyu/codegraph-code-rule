# DEVELOPMENT.md — 本仓库维护者指南

> 本文件仅用于维护 `code-rule-codegraph` 仓库本身，**不分发给使用者**。
> 分发给使用者的纯净包是 `codegraph-spec/`（只含 docs/scripts(仅 verify-spec)/package.json/README/FEEDBACK）+ 根 `CLAUDE.md`。

## 项目结构

```
.
├── CLAUDE.md                   ← 分发模板（纯净，cp 给使用者项目根）
├── DEVELOPMENT.md              ← 本文件（维护者指南，不分发）
├── .claude/                    ← Claude Code 会话配置
├── codegraph-main/             ← 上游 codegraph 源码参考（gitignore，不修改）
├── __tests__/                  ← spec-fixtures + per-rule-test（维护测试资产，不分发）
│   └── spec-fixtures/per-rule-test/{test-rule.mjs, run-all.sh, SUMMARY.md}
├── scripts/
│   └── run-fixtures.mjs        ← 维护测试运行器（跑 __tests__ fixture，不分发）
├── .github/workflows/
│   └── spec-check.yml          ← 本仓库 CI（跑 verify-spec + fixture，不分发）
├── .backup/                    ← 改动前备份（gitignore，维护用，不分发）
└── codegraph-spec/             ← 纯净分发包（cp 给使用者）
    ├── docs/                   ← 规则文档（00-07 + per-language/）
    ├── scripts/
    │   └── verify-spec.mjs     ← 仅此一个（使用者扫描工具）
    ├── package.json
    ├── README.md               ← 分发模板 README
    └── FEEDBACK.md             ← 反馈指南
```

## 校验四层（改 spec 规则 / 脚本 / 文档后必跑）

> ① 反模式静态扫描 → ② codegraph 索引可达性 → ③ subagent 复核 → ④ 备份与回滚。任一不过 → 修补或回滚。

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
| 改 fixture（bad.<ext> / good.<ext>） | agent 用 `__tests__/spec-fixtures/per-rule-test/run-all.sh` 单条 fixture 跑 + 写一段到 SUMMARY.md |
| 新增 CB.* / CP.* / N.* 规则 | agent 写 fixture + 跑通 → 把"为什么进 CLAUDE.md"写进 SUMMARY.md |

派单示例：
```
Agent({ subagent_type: 'general-purpose',
  prompt: '跑 `node codegraph-spec/scripts/verify-spec.mjs codegraph-main/src` 并报告哪些 rule 的 violations 数变了' })
```

### 第 4 层 · 备份与回滚（脚本 / 规范不完善时）

> **先备份再改**，备份目录在根 `.backup/`（gitignore，不入仓）。

```bash
# 1. 备份当前关键文件
BACKUP=.backup/v<N>-<简短描述>   # 如 v0.11-pure-distribution-template
mkdir -p "$BACKUP"
cp CLAUDE.md codegraph-spec/scripts/verify-spec.mjs codegraph-spec/README.md "$BACKUP/"

# 2. 改源码 + 跑三层校验
# ... 修改 ...

# 3. 对比备份，确认变更符合预期
diff -r "$BACKUP" CLAUDE.md codegraph-spec/

# 4. 若校验失败 → 从备份恢复
cp "$BACKUP"/verify-spec.mjs codegraph-spec/scripts/verify-spec.mjs
```

**触发备份的场景**：
- 改 `verify-spec.mjs` 的 `RULES` 字典（增/删/改规则）
- 改 `codegraph-spec/README.md` / `CLAUDE.md` 必做 / 必避 / 校验流程章节
- 改 `docs/06-anti-patterns.md` 或任何 per-language 规则文档

**不触发**：仅改 CHANGELOG / fixture 内容（fixture 是测试用例，错了直接重写）。

## 分发模型

使用者通过 `cp -r codegraph-spec CLAUDE.md /目标项目/` 获得纯净规范：
- 目标项目根得到 `CLAUDE.md`（纯净模板）+ `codegraph-spec/`（docs/scripts/package.json/README/FEEDBACK）
- **不分发**：`DEVELOPMENT.md`、`codegraph-main/`、`__tests__/`、`scripts/run-fixtures.mjs`、`.github/`、`.backup/`（这些是本仓库维护资产，留在根）

改 `CLAUDE.md` / `codegraph-spec/` 内任何文件时，确保不含本仓库内部信息（`codegraph-main/`、`__tests__/`、`.backup/`、维护流程）—— 它们是面向使用者的纯净分发物。反馈渠道见 `codegraph-spec/FEEDBACK.md`。
