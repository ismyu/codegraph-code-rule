# 文档风格指南（Style Guide）

> 所有 `docs/` 下的规范文档应遵循统一的结构，便于 agent 和人类阅读。

---

## 文档类型与格式

本项目有 **3 种文档类型**，每种有固定的章节结构：

### 类型 1：规则（Rules）— `01`~`05`、per-language/*

每条规则包含 **4 个必需章节**（顺序固定）：

```markdown
## 规则 X.N：标题

### AI 检查点
- [ ] 可机器读取的清单（用于自动验证）
- [ ] 用动词开头
- [ ] 具体到能写 regex 检测

### 为什么
（1-3 段）技术原理，说明 codegraph 行为对这条规则的影响。

### 正例
\`\`\`typescript
// ✅ 符合规则
\`\`\`

### 反例
\`\`\`typescript
// ❌ 违反规则
\`\`\`

### 验证方法
\`\`\`bash
# 跑什么命令验证
\`\`\`
```

**为什么这样分章节**：
- **AI 检查点** → 机器可读，可写 verify-spec.mjs 规则
- **为什么** → 人类理解 codegraph 行为对规则的影响
- **正例 / 反例** → 视觉对比
- **验证方法** → 闭环（写完 → 验证 → 调整）

### 类型 2：反模式（Anti-Patterns）— `06`

每条反模式包含 **3 个必需章节**（快速对照）：

```markdown
## 反模式 A.N：标题

### 症状
\`\`\`typescript
// 实际看到的有害代码
\`\`\`

### 根因
（1-2 句）为什么这样写会导致 codegraph 拿不到准确上下文。

### 修复
\`\`\`typescript
// 正确写法
\`\`\`

详见 `XX.md §X.N`
```

**为什么这样分章节**：
- 反模式是**快速对照**清单，不是详细教程
- 一眼能看出"问题 → 原因 → 修复"
- 链接到详细规则文档

### 类型 3：边界情况（Borderline Cases）— `07`

每个边界情况包含 **4 个必需章节**：

```markdown
## 边界 B.N：标题

### 现象
\`\`\`typescript
// 实际代码（让情况具体）
\`\`\`

实测：
- `codegraph search "..."` → 什么结果

### 根因
（1-2 段）codegraph 内部为什么这样处理。

### 影响
（对 agent 使用的影响）

### 规范建议
\`\`\`typescript
// 怎么写
\`\`\`
```

**为什么这样分章节**：
- 边界情况 = 经验性发现，必须有实测数据
- 现象 + 根因 = 理解
- 影响 + 规范建议 = 行动

---

## 通用约定

### 命名规范

| 元素 | 格式 | 示例 |
|---|---|---|
| 一级标题 | `#` | `# Codegraph-Friendly Coding Specification` |
| 文档大节 | `##` | `## 规则 1.1：命名空间完整且一致` |
| 子章节 | `###` | `### AI 检查点` |
| 子子章节 | `####` | `#### TS/JS：class 字段 vs 方法` |

### 引用规范

- 内部链接用相对路径：`[01-naming-conventions.md](../01-naming-conventions.md)`
- 引用具体规则：`[§1.1](../01-naming-conventions.md#规则-11命名空间完整且一致)`
- 引用其他文档章节：`[00-capability-matrix.md](../00-capability-matrix.md)`

### 代码示例规范

- **总是**给语言标识：```typescript、```python、```go
- **总是**用 ✅ / ❌ 标记（中文环境用「符合」/「违反」也 OK）
- **总是**带简短注释解释为什么这样写
- 长代码块拆成多个，**不要**塞 200 行在一个 block

### 中英混排

- 文档语言：**简体中文**（与用户偏好一致）
- 技术术语保留英文：`qualified_name`、`NodeKind`、`interface`、`trait`
- 示例代码注释用中文 + 英文混排，看受众

### 表格规范

- 列对齐：数字右对齐、文本左对齐
- 表头加粗（markdown 自动）
- 表格只用于"多列对比"，不用于"段落排版"

---

## 文档生命周期

### 新增规则

1. 在对应 `XX.md` 加新规则（保持编号顺序）
2. 如果是反模式，同时在 `06-anti-patterns.md` 加链接
3. 写 `__tests__/spec-fixtures/<章节>/<语言>/bad.<ext> + good.<ext> + README.md`
4. 跑 `node codegraph-spec/scripts/run-fixtures.mjs` 验证
5. 更新 `CHANGELOG.md`

### 修改规则

1. 修改 `XX.md`
2. 如果变更影响现有 fixture → 更新 fixture
3. 重跑 `node codegraph-spec/scripts/run-fixtures.mjs`
4. 更新 `CHANGELOG.md`

### 废弃规则

1. 在规则末尾加 `> **已废弃**（YYYY-MM-DD）：...原因...`
2. 不删除（保留历史）
3. 链接到替代规则

---

## 反 YAGNI 原则（什么**不要**做）

| 不要做 | 原因 |
|---|---|
| ❌ 写超过 100 行的单条规则 | 规则太长，AI 无法聚焦 |
| ❌ 重复通用规则到 per-language | 重复增加维护成本 |
| ❌ 写"理论正确"但没实测的规则 | 没有 fixture 的规则不可信 |
| ❌ 用 emoji 装饰标题 | 噪音，AI 阅读不友好 |
| ❌ 把示例代码截断 | 不完整示例误导 |
| ❌ 用 `we recommend` 等模糊词 | 规则必须明确"应该/不应该" |

---

## 写作清单（写新规则前自检）

- [ ] 这条规则有实证支持吗？（至少有 1 个 fixture 或实测数据）
- [ ] 写完后能用 codegraph 命令验证吗？
- [ ] 反例是否具体到能写 regex 检测？
- [ ] 链接到 `00-capability-matrix.md` 里的具体能力？
- [ ] per-language 规则是否真的"语言特定"？（不与通用规则重复）
- [ ] AI 检查点是否包含可机器验证的清单？

---

## 工具支持

| 工具 | 用途 |
|---|---|
| `codegraph-spec/scripts/verify-spec.mjs` | 自动检测反模式（基于 06） |
| `codegraph-spec/scripts/run-fixtures.mjs` | 自动跑所有 fixture 并生成 RESULTS.md |
| `.github/workflows/spec-check.yml` | CI 集成 |
| `__tests__/spec-fixtures/` | 每个规则的实证测试 |
