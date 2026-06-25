# codegraph-friendly-spec

> 让代码在 codegraph 里可被准确搜索的编码规范。
>
> Agent 约束见 [`../CLAUDE.md`](../CLAUDE.md)（项目根，cp 到你的项目根即生效）。

## 安装

```bash
# 在本仓库根目录执行：codegraph-spec/ + 纯净 CLAUDE.md 一起 cp 到你的项目根
cp -r codegraph-spec CLAUDE.md /你的项目目录/
```

## 文档

| 类别 | 路径 |
|---|---|
| 完整规则 | [docs/](docs/) |
| per-language（12 种语言） | [docs/per-language/](docs/per-language/) |
| 反模式速查 | [docs/06-anti-patterns.md](docs/06-anti-patterns.md) |
| 边界情况 | [docs/07-borderline-cases.md](docs/07-borderline-cases.md) |
| 集成 / CI | [docs/INTEGRATION.md](docs/INTEGRATION.md) |
| 迭代记录 | [docs/CHANGELOG.md](docs/CHANGELOG.md) |

## 验证

```bash
# 在你的项目根目录执行
node codegraph-spec/scripts/verify-spec.mjs src/      # 扫描你的源码（或任意目标目录）
```

## 反馈与更新

发现问题或想要新语言/规则支持？见 [FEEDBACK.md](FEEDBACK.md)。

- GitHub issue：https://github.com/ismyu/codegraph-code-rule/issues
- 你的 `codegraph-spec/` 是独立副本，**不自动更新** —— 看 `docs/CHANGELOG.md` 按需迁移，或重新 cp（注意保留本地改动）
