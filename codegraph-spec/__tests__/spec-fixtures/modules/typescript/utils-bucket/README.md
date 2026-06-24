# modules/typescript/utils-bucket — utils 桶

> 覆盖规则：[`02-module-organization.md §2.1 避免 utils/ 桶`](../../../codegraph-spec/docs/02-module-organization.md)

## 现象

把不相关的工具函数堆进 `utils.ts`：
- 用户/订单/支付/字符串/日期 混在一个文件
- 13 个 export function，零业务语义
- agent 看到 `getUserById` 不知道它属于哪个 domain

## 验证方法

```bash
mkdir -p /tmp/cg-utils-test && cp bad.ts /tmp/cg-utils-test/index.ts
cd /tmp/cg-utils-test && CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init && codegraph index
# 查询 kind:function 看所有节点
```

## 预期结果

| 查询 | bad.ts | good.ts |
|---|---|---|
| `kind:function name:getUserById` | ✅ 1 个 | ❌ 0（重命名） |
| `kind:function name:hashPassword` | ✅ 1 个 | ❌ 0 |
| `kind:method name:UserService.findById` | ❌ 0 | ✅ 1 个 |
| `kind:method name:OrderService.calculateTotal` | ❌ 0 | ✅ 1 个 |
| `kind:method name:PaymentService.charge` | ❌ 0 | ✅ 1 个 |
| qualified_name 包含 domain | ❌ | ✅ `UserService::findById` |
| 节点总数 | 19 | 12（多域分类） |

## 实测结论

- **bad.ts**: 13 个 `export function` 都是**模块顶层**，`qualified_name` 全部扁平（`getUserById`、`hashPassword`、`chargeCard`...）
- agent 搜 `getUserById` → 拿到 `(id: string): User | null`，**不知道这是 user domain 的**
- agent 搜 `chargeCard` → 拿到 `(card: CardInfo, amount: number): PaymentResult`，**不知道这是 payment domain 的**

- **good.ts**: 9 个方法散落在 3 个 class，**每个方法通过 class 名自动归类**（`UserService::findById`、`OrderService::calculateTotal`、`PaymentService::charge`）
- agent 搜 `kind:method name:findById` 一次就能拿到所有 domain 的 findById，**业务上下文直接体现在 qualified_name**

## 规范要点

- **禁止** 创建 `utils.ts` / `helpers.ts` / `misc.ts` / `common.ts` / `shared.ts`
- 按业务域拆：`src/orders/OrderService.ts` / `src/users/UserService.ts` / `src/payments/PaymentService.ts`
- 文件路径 = 命名空间前缀，让 `qualified_name` 自带 domain 上下文
- 跨域公共 helper 放 `src/_internal/`，**不导出**（避免污染）

## 验证脚本

```bash
node ../../../codegraph-spec/scripts/verify-spec.mjs src/ --rules=utility-bucket
# 应报告 utils.ts / helpers.ts 等"通用桶"文件名
```
