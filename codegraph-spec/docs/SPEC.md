# Codegraph-Friendly Coding Specification

> **目的**：让 AI agent 通过 `codegraph_explore` / `codegraph_search` / `codegraph_node` 等 MCP 工具，**一次调用就拿到准确、完整的代码上下文**，减少甚至消除对 `Read` / `Grep` 的依赖。

## 读者

- **AI agent**（Claude Code、Cursor、opencode 等）：每条规则都包含 `### AI 检查点`，可直接放进 `CLAUDE.md` / `AGENTS.md`。
- **人类开发者**：每条规则都有 `### 为什么` 和正反例，便于理解与 review。

## 文档结构

```
docs/
├── SPEC.md                          ← 本文件（顶层导航）
├── 00-capability-matrix.md          ← Codegraph 能识别什么（权威事实清单）
├── 01-naming-conventions.md         ← 命名规范
├── 02-module-organization.md        ← 模块组织（让 qualified_name 清晰可搜）
├── 03-function-shape.md             ← 函数形态（避免巨型函数 + 动态分发）
├── 04-type-system.md                ← 类型显式性（帮助 codegraph 推断）
├── 05-call-paths.md                 ← 调用路径（避免字符串回调/注册中心）
├── 06-anti-patterns.md              ← 反模式清单（快速对照）
├── 07-borderline-cases.md           ← 边界情况（基于实测）
├── STYLE.md                         ← 文档风格指南（3 种类型 + 写作清单）
├── INTEGRATION.md                   ← 集成指南（CLAUDE.md / verify-spec / CI）
├── CHANGELOG.md                     ← 规范迭代记录
└── per-language/
    ├── typescript.md
    ├── python.md
    ├── go.md
    ├── java.md
    ├── rust.md
    ├── cpp.md
    ├── csharp.md                    ← C# 10+, ASP.NET Core
    ├── ruby.md                      ← Ruby 3.x, Rails
    ├── php.md                       ← PHP 8.x, Laravel
    ├── swift.md                     ← Swift 5.9+, SwiftUI
    ├── kotlin.md                    ← Kotlin 1.9+, Compose
    ├── dart.md                      ← Dart 3.x, Flutter
    └── README.md                    ← per-language 索引

__tests__/spec-fixtures/             ← 每个规范点都有正反例对照代码
├── README.md                        ← 总览
├── RESULTS.md                       ← 自动生成（codegraph-spec/scripts/run-fixtures.mjs）
├── naming/typescript/
├── call-paths/typescript/
├── call-paths/python/               ← Django 路由 fixture
├── call-paths/go/                   ← Gin 路由 fixture
├── type-system/typescript/
├── function-shape/typescript/       ← 巨型函数 fixture
├── modules/typescript/utils-bucket/ ← utils 桶 fixture
└── modules/typescript/circular-import/ ← 循环导入 fixture

scripts/
├── verify-spec.mjs                  ← 自动化反模式检测（12 条规则）
└── run-fixtures.mjs                 ← 自动化 fixture 验证

.github/workflows/
└── spec-check.yml                   ← CI 集成（verify-spec + run-fixtures + PR 评论）

package.json                         ← npm scripts（lint:spec / test:fixtures / test）
```

## 核心原则（5 条）

### 原则 1：让 qualified_name 清晰且唯一

Codegraph 用 `Class::method::nested` 形式构建 `qualified_name`，并对它建立 FTS5 索引。**任何让同名符号在不同上下文里被混淆的命名都会让 agent 拿到错误的节点**。

→ 见 `01-naming-conventions.md`

### 原则 2：函数/方法体量要小

巨型函数（>200 行）让 codegraph 的 call-path 输出爆炸，且让 named-token 解析失效。**函数应当职责单一、行为可预测**。

→ 见 `03-function-shape.md`

### 原则 3：避免动态分发

字符串回调、注册中心、反射调用、计算属性访问 —— 这些都是 codegraph 的盲区。**直接调用、显式传函数**。

→ 见 `05-call-paths.md`

### 原则 4：类型显式化

显式类型注解 → codegraph 能推断 `extends`/`implements`/`type_of` 边。**类型注解是免费的索引信息**。

→ 见 `04-type-system.md`

### 原则 5：导入显式化

`import { Foo } from './bar'` 比 `Foo` 全局引用更利于 codegraph 跨文件解析。**每个被引用的外部符号都要有 import**。

→ 见 `02-module-organization.md`

## 验证流程（如何测试能力边界）

每个 `spec-fixtures/<rule>/` 子目录里有两个文件：

- `bad.<ext>` — 反例（违反规则）
- `good.<ext>` — 正例（遵守规则）

验证流程：
1. 在 `spec-fixtures/<rule>/` 下 `codegraph init` 并索引
2. 用 `codegraph_search`、`codegraph_explore`、`codegraph_node` 测试：
   - 反例：agent 是否拿到错误/缺失/不确定的节点
   - 正例：agent 是否一次拿到准确节点
3. 记录测试结果到 `__tests__/spec-fixtures/<rule>/RESULT.md`

## 能力边界（详见 `00-capability-matrix.md`）

| 类别 | 强项 | 弱项/盲区 |
|---|---|---|
| 静态结构 | class/interface/function/method 全节点 | 字符串 callback、注册中心 |
| 调用关系 | 直接调用 + 合成边（callback/re-render/JSX） | 反射、computed access |
| 跨文件 | import 解析 + 同文件优先 + 同语言家族门控 | 跨语言边界（除非同家族） |
| 搜索 | name/qualified_name/docstring/signature FTS5 | 注释代码、字符串字面量 |
| 框架 | React/Vue/Svelte/Spring/Express/Django/Gin... | 自研框架、内部 DSL |

## 适用范围

- **覆盖语言**：codegraph 支持的全部 30+ 语言（见 `00-capability-matrix.md` 的"语言"章节）
- **核心**：TypeScript / JavaScript / Python / Go / Java / Rust / C++ / C# / Ruby / PHP / Swift / Kotlin / Dart
- **次要**：Lua / Luau / Scala / R / Pascal / Objective-C
- **前端组件**：Svelte / Vue / Astro / Razor

## 修订记录

| 版本 | 日期 | 主要变更 |
|---|---|---|
| 0.2 | 2026-06-24 | 5 组新 fixture + run-fixtures.mjs + 6 种新语言 per-language + CI 集成 + STYLE.md |
| 0.1 | 2026-06-24 | 初稿（基于 codegraph-main@1.1.0） |