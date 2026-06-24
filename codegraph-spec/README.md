# codegraph-friendly-spec

> 让代码在 codegraph 里可被准确搜索的编码规范。
>
> Agent 约束见 [`../CLAUDE.md`](../CLAUDE.md)（项目根）。

## 安装

```bash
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
| Fixture 实测 | [__tests__/spec-fixtures/RESULTS.md](__tests__/spec-fixtures/RESULTS.md) |
| 迭代记录 | [docs/CHANGELOG.md](docs/CHANGELOG.md) |

## 验证

```bash
# 在 codegraph-spec/ 目录下
node scripts/verify-spec.mjs ../codegraph-main/src   # 或任意目标目录
node scripts/run-fixtures.mjs                        # 跑全部 fixture
```