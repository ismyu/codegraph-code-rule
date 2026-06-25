# Spec Fixtures（规范测试用例）

> **目的**：每个规范点都有对照代码（正例 vs 反例），用 codegraph 验证搜索结果差异，作为"规范有效性"的实证。

## 目录结构

```
__tests__/spec-fixtures/
├── README.md                   ← 本文件
├── RESULTS.md                  ← 所有 fixture 的实测结果
├── naming/
│   └── typescript/
│       ├── bad.ts              ← 反例
│       ├── good.ts             ← 正例
│       └── README.md           ← 验证方法
├── modules/
├── function-shape/
├── type-system/
│   └── typescript/
│       ├── bad.ts
│       ├── good.ts
│       └── (README.md 待补)
├── call-paths/
│   └── typescript/
│       ├── bad.ts
│       ├── good.ts
│       └── (README.md 待补)
└── anti-patterns/
```

## 当前覆盖

| 规范章节 | 语言 | Fixture | 实测状态 |
|---|---|---|---|
| 命名 §1.1-1.7 | TypeScript | `naming/typescript/` | ✅ 已实测 |
| 类型 §4.1-4.7 | TypeScript | `type-system/typescript/` | ✅ 已实测 |
| 调用路径 §5.1-5.9 | TypeScript | `call-paths/typescript/` | ✅ 已实测 |

## 验证方法（通用）

每个 fixture 都按以下流程验证：

```bash
# 1. 创建临时目录并复制文件
mkdir -p /tmp/test-fixture && cp __tests__/spec-fixtures/<group>/<lang>/<file> /tmp/test-fixture/index.ts

# 2. 初始化 codegraph
cd /tmp/test-fixture
CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init

# 3. 用 MCP 工具查询
# （从 Claude Code 中用 mcp__codegraph__codegraph_search 等）
```

## 已完成测试的查询模板

### 命名规范

```bash
# 反例不应找到
codegraph search "kind:method name:findById"   # 在 bad.ts 上
codegraph search "name:processUserRegistration"  # 在 bad.ts 上

# 正例应找到
codegraph search "kind:method name:findById"   # 在 good.ts 上
codegraph search "name:processUserRegistration"  # 在 good.ts 上
```

### 类型系统

```bash
# 签名对比
codegraph_node UserService.findById  # bad.ts: (id) | good.ts: (id: string): Promise<User | null>

# interface 索引
codegraph search "kind:interface name:UserRepository"  # good.ts 找到，bad.ts 找不到
```

### 调用路径

```bash
# 服务定位器：切断调用追踪
codegraph_callers "charge"  # bad.ts: No callers | good.ts: 找到 OrderServiceGood::place

# 字符串 callback 不可见
codegraph search "name:handleTimeout"  # bad.ts: 找不到（字符串引用）
```

## 实测结论摘要

详见 `RESULTS.md`。核心结论：

1. **匿名 default export 内部方法完全不索引**（最重要！）
2. **类型注解决定 signature 内容** —— `any` 让搜索"返回 User 的函数"失效
3. **服务定位器切断调用追踪** —— 全局对象调用关系不可见
4. **接口方法不直接作为 method 节点** —— 用接口名搜

## 如何扩展更多测试

每新增一个规范点，建议：

1. 在对应目录下创建 `bad.<ext>` 和 `good.<ext>`
2. 写 `README.md` 描述：
   - 覆盖哪条规则
   - 怎么验证
   - 预期结果
3. 运行实测，记录到 `RESULTS.md`
4. 根据实测调整规范（迭代）

## 待补 fixture（优先级）

| 优先级 | 规范章节 | 语言 |
|---|---|---|
| 高 | 函数形态 §3.1（巨型函数） | TypeScript |
| 高 | 模块组织 §2.1（utils/ 桶） | TypeScript |
| 高 | 模块组织 §2.4（循环导入） | TypeScript |
| 中 | 命名 §1.6（默认导出聚合） | TypeScript |
| 中 | 类型 §4.5（复杂嵌套类型） | TypeScript |
| 中 | 调用路径 §5.5（Express 路由） | TypeScript |
| 低 | 命名 §1.4（命名风格混用） | Python |
| 低 | 类型 §4.3（鸭子类型） | Python |
| 低 | 调用路径 §5.7（显式状态机） | Python |