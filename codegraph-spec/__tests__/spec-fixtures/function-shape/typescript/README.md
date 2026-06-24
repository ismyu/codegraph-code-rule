# function-shape/typescript — 巨型函数

> 覆盖规则：[`03-function-shape.md §3.1 函数体 ≤ 50 行`](../../../codegraph-spec/docs/03-function-shape.md)

## 现象

把多个职责塞进一个函数（>100 行）：
- `validation` + `pricing` + `persistence` + `notification` + `logging` 全部堆在 `processOrder` 里

## 验证方法

```bash
# 1. bad.ts
mkdir -p /tmp/cg-fn-test && cp bad.ts /tmp/cg-fn-test/index.ts
cd /tmp/cg-fn-test && CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init && codegraph index

# 2. good.ts
mkdir -p /tmp/cg-fn-good && cp good.ts /tmp/cg-fn-good/index.ts
cd /tmp/cg-fn-good && CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init && codegraph index
```

## 预期结果

| 查询 | bad.ts | good.ts |
|---|---|---|
| `kind:function name:processOrder` | ✅ 1 个 | ✅ 1 个（method） |
| `kind:method name:validate` | ❌ 0（不可见） | ✅ 1 个 |
| `kind:method name:priceOrder` | ❌ 0 | ✅ 1 个 |
| `kind:method name:calculateDiscount` | ❌ 0 | ✅ 1 个 |
| `kind:method name:persist` | ❌ 0 | ✅ 1 个 |
| `kind:method name:notify` | ❌ 0 | ✅ 1 个 |
| `kind:method name:log` | ❌ 0 | ✅ 1 个 |
| 节点总数 | **4** | **11** |
| `codegraph_node processOrder` body | 不显示（被截断） | 显示 |

## 实测结论

- bad.ts 的 `processOrder` 对 agent **不透明**：`codegraph_node` 只返回签名 `(order: Order): Promise<OrderResult>`，内部职责完全不可见
- agent 想理解 "订单处理流程" 必须 Read 整个文件，且无法直接跳到某个子职责
- 拆分后 7 个方法都成为独立可搜索节点，agent 一次 `codegraph_search kind:method` 就能看到所有职责

## 规范要点

- 函数体 **≤ 50 行**（去除空行和注释）
- 多个职责 → 拆为多个 **private method**（或独立函数）
- 主函数变成"组装器"（7-15 行）
- private method 命名清晰表达意图（`validate` / `priceOrder` / `persist` / `notify` / `log`）
