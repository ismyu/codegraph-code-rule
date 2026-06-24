# modules/typescript/circular-import — 循环导入

> 覆盖规则：[`02-module-organization.md §2.4 避免循环导入`](../../../codegraph-spec/docs/02-module-organization.md)

## 现象

`a.ts` 导入 `b.ts`，`b.ts` 又导入 `a.ts`：
- 运行时报 `Cannot access 'ClassB' before initialization`（部分模块求值）
- codegraph 静态解析时**部分 references 丢失**

## 验证方法

```bash
# bad
rm -rf /tmp/cg-circ-bad && mkdir -p /tmp/cg-circ-bad/src
cp bad-a.ts /tmp/cg-circ-bad/src/a.ts
cp bad-b.ts /tmp/cg-circ-bad/src/b.ts
cd /tmp/cg-circ-bad && CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init && codegraph index

# good (mediator pattern)
rm -rf /tmp/cg-circ-good && mkdir -p /tmp/cg-circ-good/src
cp good.ts good-b.ts good-mediator.ts /tmp/cg-circ-good/src/
cd /tmp/cg-circ-good && CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init && codegraph index
```

## 预期 / 实测结果

| 查询 | bad（循环） | good（mediator） |
|---|---|---|
| 节点总数 | 14 | 21 |
| 边总数 | 26 | 41 |
| `createA.callees` | **1 个**（`ClassA`，丢失 `new ClassB()`） | **2 个**（`Mediator` + `ClassA`） |
| `ClassA.callers` | 2（`createA` + `a`） | 2（`a` + `createA`） |

## 实测结论

- **循环导入不会让 codegraph 完全失败**（nodes 都能索引）
- **但 call graph 不完整**：`createA` 在 `a.ts:24` 调用了 `new ClassB()`，但 `codegraph_callees createA` 只返回 `ClassA`，**丢失了 `ClassB` 的构造调用**
- 这是因为循环导入时 `b.ts` 的 exports 在 `a.ts` 求值时尚未初始化，codegraph 静态分析时**保守跳过**了未完全解析的引用
- 修复方案：**用 mediator 模式**（让 a/b 通过第三方协调，避免互相 import），或 **提取共享类型到第三个文件**

## 规范要点

- **禁止** 模块间互相 import（`a.ts` 不能 import `b.ts`，反之亦然）
- 互相依赖的两个模块：
  - 提取共享 interface 到第三个文件（`types.ts`）
  - 或用 mediator / event bus 解耦
  - 或用 DI 容器在运行时注入
- codegraph 静态分析要求**单向依赖图**（DAG）
- 验证：`codegraph_callees` 应包含函数体里所有 `new X()` / `xxx.method()` 调用

## 验证脚本

循环导入目前**没有**自动检测规则（`verify-spec.mjs` 不解析跨文件 import）。
建议在 PR review 用 codegraph 工具人工验证：
```bash
codegraph_callees <某个被循环导入的函数>
# 应包含函数体里所有调用
```
