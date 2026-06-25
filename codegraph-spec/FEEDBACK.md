# 反馈与更新（FEEDBACK）

> 使用 codegraph-spec 过程中发现问题？本文件说明：如何反馈、上游如何修、你如何拿修复。

## 先判断：通用问题 还是 本地特化？

| 类型 | 例子 | 去哪 |
|---|---|---|
| **通用问题**（回流惠及所有人）| verify-spec 误报/漏报某反模式；规则对某框架失效；描述不准；想支持新语言/框架 | 上游 issue |
| **本地特化**（只你团队用）| 公司内部框架；特定代码风格约定 | **改你本地 `codegraph-spec/` 副本，不回流** |

通用问题反馈上游；本地特化留在本地副本（cp 走的副本是独立的，随便改）。

## 反馈要素（提 issue 必备）

1. **规则名**：verify-spec 输出的 `rule` 字段（如 `short-identifier`、`dynamic-method-call`）
2. **最小复现代码**：bad 样本，≤ 20 行，稳定触发
3. **分类**：误报（不该报）/ 漏报（该报没报）/ 描述不准 / 新规则建议 / 新语言支持
4. **实测证据**：verify-spec 输出 + `codegraph query`/`codegraph callees` 结果（证明信息缺失或错误）
5. **版本**：`codegraph-spec/package.json` 的 `version` 字段

## 反馈渠道

- **GitHub issue（推荐）**：https://github.com/ismyu/codegraph-code-rule/issues
- **PR**：直接加 bad/good fixture 到 `__tests__/spec-fixtures/`，附复现说明

## 上游修复流程（反馈后的预期）

1. 维护者建 bad/good fixture 复现问题
2. 跑校验四层（静态扫描 + codegraph 索引可达性 + subagent 复核 + 备份对比）
3. 修复写入 `docs/CHANGELOG.md` + `package.json` 版本号递增
4. 关闭 issue 并 @ 反馈者

## 更新机制（拿上游修复）

你的 `codegraph-spec/` 是 cp 来的**独立副本，不自动更新**。拿修复有两种方式：

### 方式 A：重新 cp（无本地改动时最简）

```bash
cp -r codegraph-spec CLAUDE.md /你的项目目录/
```

⚠️ 会覆盖你对 `codegraph-spec/` 的本地改动。

### 方式 B：按 CHANGELOG 迁移（有本地改动时）

1. 查上游 `docs/CHANGELOG.md` 从你的版本到最新的条目
2. 只迁移你需要的修复（改你的 `verify-spec.mjs` / `docs/`）
3. 保留你的本地特化规则

**查你的版本**：`grep version codegraph-spec/package.json`，对照 CHANGELOG 顶部。
