# 集成使用指南（Integration Guide）

> **目的**：把 `docs/` 下的 Codegraph-Friendly 规范接入项目日常工作流 —— 让 AI agent（Claude Code / Cursor / opencode 等）**默认** 按规范读代码、写代码、查代码。

---

## 1. 三种集成方式

| 级别 | 适用场景 | 改动量 | 效果 |
|---|---|---|---|
| **A. 极简** | 想立即试一下 | 5 分钟 | AI 知道有规范存在 |
| **B. 推荐** | 团队项目 | 30 分钟 | AI 强制遵守 + 自动检查 |
| **C. 完整** | 大型/长期项目 | 2 小时 | 规范进 CI + PR Gate |

---

## 2. 方式 A：极简（5 分钟）

把以下几行直接粘到你的 `CLAUDE.md`：

```markdown
# Codegraph-Friendly Coding Spec

读代码前先看 `codegraph_*` MCP 工具的结果，不要盲 Read。详细规范见 `docs/`。

## 强约束（必须遵守）

1. **禁止匿名 default export**（A1 反模式）
2. **禁止 `any`**（A7 反模式）
3. **禁止字符串 callback**（A4 反模式）
4. **禁止服务定位器**（A5 反模式）
5. **巨型函数（>50 行）必须拆分**（§3.1）
6. **命名 PascalCase / camelCase 一致**（§1.1-1.7）
```

**效果**：
- AI 会避免最严重的反模式
- AI 知道 `docs/` 是规范来源
- 不会强制检查（无自动化）

---

## 3. 方式 B：推荐（30 分钟）

### 3.1 把规范嵌入 `CLAUDE.md`

把这个仓库根目录的 `CLAUDE.md` **完整复制**到你的项目根（重命名 `docs/` 路径为你的实际位置）。

关键点（直接复用本仓库 `CLAUDE.md` 的内容）：

```markdown
# 必读：Codegraph-Friendly Coding Spec

读 / 改 / 写代码前 **必须** 先看：

| 场景 | 必看 |
|---|---|
| 改命名 | `docs/01-naming-conventions.md` |
| 拆 / 合模块 | `docs/02-module-organization.md` |
| 写 / 改函数 | `docs/03-function-shape.md` |
| 涉及类型 | `docs/04-type-system.md` |
| 调用链 / 流程 | `docs/05-call-paths.md` |
| 想用"快速写法" | `docs/06-anti-patterns.md`（先查反例） |
| 不确定边界 | `docs/07-borderline-cases.md` |

## 压缩前的检查清单

每次结束前自查：

- [ ] 没有 `export default { ... }` / `module.exports = { ... }`
- [ ] 没有 `: any` / `as any` / `@ts-ignore`
- [ ] 没有字符串 callback（`setTimeout('fn', ...)` / `handlers['x']()`）
- [ ] 没有服务定位器（`Services.foo()` 全局对象）
- [ ] 没有 `obj[methodName](...)` 动态分发
- [ ] 命名 PascalCase / camelCase 一致
- [ ] 函数 < 50 行
- [ ] 显式类型注解（不依赖推断）

## 验证流程

1. 改完跑 `node codegraph-spec/scripts/verify-spec.mjs src/`
2. 看 `codegraph_*` MCP 工具能否一次拿到准确节点
3. 不行 → 调整命名 / 类型 / 模块结构
```

### 3.2 跑自动检查

在 `package.json` 加脚本：

```json
{
  "scripts": {
    "lint:spec": "node codegraph-spec/scripts/verify-spec.mjs src/",
    "lint:spec:json": "node codegraph-spec/scripts/verify-spec.mjs src/ --format=json > spec-report.json"
  }
}
```

然后：

```bash
npm run lint:spec
```

**效果**：
- AI 写代码时**自我审查**（CLAUDE.md 是高优先级指令）
- 提交前**自动**检查
- 强制发现 A1 / A4 / A5 / A7 等致命反模式

### 3.3 在 `.gitignore` 加 codegraph 索引

```gitignore
.codegraph/
```

这样本地索引不进 git，但每个开发者自己跑 `codegraph init` 生成。

---

## 4. 方式 C：完整（2 小时）

在 B 的基础上，加 CI 集成。

### 4.1 GitHub Actions 示例

```yaml
# .github/workflows/spec-check.yml
name: Codegraph Spec Check

on:
  pull_request:
    paths:
      - 'src/**'
      - '__tests__/spec-fixtures/**'

jobs:
  spec-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Install codegraph
        run: npm install -g @anthropic/codegraph

      - name: Run spec verification
        env:
          CODEGRAPH_ALLOW_UNSAFE_NODE: 1
        run: |
          node codegraph-spec/scripts/verify-spec.mjs src/ --format=json > spec-report.json || EXIT=$?
          if [ -n "$EXIT" ]; then exit $EXIT; fi

      - name: Upload report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: spec-report
          path: spec-report.json
```

### 4.2 加 PR 评论机器人（可选）

```yaml
      - name: Comment on PR
        if: failure()
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            const report = JSON.parse(fs.readFileSync('spec-report.json', 'utf8'));
            const errors = report.findings.filter(f => f.severity === 'error');
            if (errors.length === 0) return;

            const body = `## 🤖 Codegraph Spec Violations
            Found **${errors.length}** errors in this PR:
            ${errors.slice(0, 10).map(f => `- \`${f.filePath}:${f.line}\` — ${f.message}`).join('\n')}
            See full report in artifacts.`;

            github.rest.issues.createComment({
              issue_number: context.issue.number,
              owner: context.repo.owner,
              repo: context.repo.repo,
              body
            });
```

### 4.3 把 `__tests__/spec-fixtures/` 作为合约测试

```bash
# 1. 跑 codegraph 索引
CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init

# 2. 用 mcp__codegraph__codegraph_search 验证每个 fixture
# 命名 fixture：搜索 kind:method name:findById
# 类型 fixture：搜索 kind:interface name:UserRepository
# 调用 fixture：搜索 kind:method name:charge

# 3. 任何 fixture 行为变化 → 规范需要更新
```

---

## 5. AI agent 集成要点

### 5.1 优先级

`CLAUDE.md` 的指令**高于** `docs/` 的建议。AI 会先看 CLAUDE.md。

### 5.2 不要把 `docs/` 全文塞进 CLAUDE.md

CLAUDE.md 是**高优先级入口**。塞太多反而稀释关键约束。

**正确做法**：

```markdown
# CLAUDE.md
- 强约束：6-8 条（直接列出）
- 指引：链接到 `docs/`
- 不放：详细反例（链接即可）
```

### 5.3 让 AI 主动验证

`CLAUDE.md` 加一句：

```markdown
## 改完代码后

必须用 `codegraph_*` MCP 工具验证：能否一次拿到准确节点？
拿不到 → 调整命名 / 类型 / 模块结构，不要凑合。
```

这样 AI 会**主动**调用 `codegraph_search` / `codegraph_node` 验证，而不是写完就完。

### 5.4 Hook 强制（Claude Code）

可以加 stop hook 强制 AI 写完后跑 `verify-spec`：

```json
// .claude/settings.json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node codegraph-spec/scripts/verify-spec.mjs src/ --quiet"
          }
        ]
      }
    ]
  }
}
```

有 error 时 exit code 1，会触发继续。

---

## 6. 验证规范本身的"能力边界"

### 6.1 跑现有 fixture

```bash
# 单个 fixture
mkdir -p /tmp/test && cp __tests__/spec-fixtures/naming/typescript/bad.ts /tmp/test/index.ts
cd /tmp/test && CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init
# 然后用 MCP 工具查

# 跑所有 fixture
for f in __tests__/spec-fixtures/**/bad.ts; do
  echo "=== $f ==="
  mkdir -p /tmp/cg-test && cp "$f" /tmp/cg-test/index.ts
  cd /tmp/cg-test && CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init > /dev/null 2>&1
  # ... 跑断言
  cd - > /dev/null
done
```

### 6.2 添加新 fixture

每个规范点都应该有 fixture：

```
__tests__/spec-fixtures/<group>/<lang>/
├── bad.<ext>        # 反例
├── good.<ext>       # 正例
└── README.md        # 验证方法
```

详见 `__tests__/spec-fixtures/README.md`。

### 6.3 规范迭代

发现新情况时：

1. 写新 fixture（bad + good）
2. 跑 `verify-spec.mjs` 看是否检测
3. 跑 `codegraph_*` 工具对比 bad/good 行为
4. 更新 `docs/` + `RESULTS.md`
5. 更新 `CHANGELOG.md` 记录变更

---

## 7. 常见问题

### Q1：verify-spec.mjs 在大代码库上会慢吗？

不会。它是纯文本正则扫描，O(n) 线性，**不**依赖 codegraph 索引。10K 文件 < 5 秒。

### Q2：能扩展新规则吗？

可以。`codegraph-spec/scripts/verify-spec.mjs` 的 `RULES` 对象加新条目即可：

```js
RULES['my-rule'] = {
  severity: 'warning',
  docs: '06-anti-patterns.md#反模式-aXX',
  check(filePath, content, lines) {
    // 返回 findings 数组
    return [];
  }
};
```

详见脚本顶部注释。

### Q3：能跟 ESLint / Prettier 共存吗？

能。`verify-spec.mjs` 检查的是 **codegraph-specific 反模式**（命名/类型/动态分发），不重复 ESLint 的语法 / 风格检查。建议：

- `verify-spec.mjs` → codegraph 专用（CI 必跑）
- `eslint` → 通用 lint
- `prettier` → 格式化

### Q4：规范更新了，AI 不读新版本怎么办？

- `CLAUDE.md` 顶部放日期戳：`- 规范版本：v0.2 (2026-06-25)`
- `CHANGELOG.md` 记每次变更
- 重大变更发团队通告

### Q5：能禁用某些规则吗？

可以：

```bash
# 单个规则禁用
node codegraph-spec/scripts/verify-spec.mjs src/ --rules=anonymous-export,any-usage

# 大型项目分批：先关 warning
node codegraph-spec/scripts/verify-spec.mjs src/ --rules=anonymous-export,string-callback
```

---

## 8. 推荐组合

### 小型项目 / 试用

- 方式 A（极简）
- 跑 `codegraph init` 看效果
- 不强制

### 中型项目 / 团队

- 方式 B（推荐）
- `CLAUDE.md` + `verify-spec.mjs`
- pre-commit hook 跑 `verify-spec.mjs`

### 大型 / 长期

- 方式 C（完整）
- CI 集成 + PR Gate + 合约测试
- 季度复盘规范

---

## 9. 反馈

规范有问题？在 `docs/CHANGELOG.md` 末尾加 issue：

```markdown
## YYYY-MM-DD — Issue: <标题>

- 触发：实测 / 用户反馈 / AI agent 卡住
- 现状：<描述>
- 建议：<修改>
- 影响：<影响范围>
```

或者直接改 `docs/` 对应章节 + 更新 `CHANGELOG.md`。
