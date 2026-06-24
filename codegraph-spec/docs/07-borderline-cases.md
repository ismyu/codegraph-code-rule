# 07 - 边界情况

> agent 容易踩到的"看起来能 / 实际不能"或"看似不能 / 实际能"的边界。
> 每条用「现象 → 应对」对照。

---

## B1 interface 方法不直接出现在 `kind:method` 搜索

**现象**：`kind:method name:charge` 找不到 interface 里的方法（接口方法不是独立 method 节点）。

**应对**：
- 用 `kind:interface name:Foo` + `codegraph_node Foo` 看接口体
- 或搜具体实现类的 method
- 优先用 `codegraph_explore "PaymentService charge"`

---

## B2 字符串字面量联合不展开 enum_member

**现象**：`type Status = 'a' | 'b'` 不展开为独立 `enum_member` 节点（`query "Pending"` 模糊匹配）。

**应对**：用 `enum` 代替 —— `enum Status { A = 'a', B = 'b' }`

---

## B3 超大函数仍可索引但 explore 截断

**现象**：`codegraph_node processOrder` body 被 explore budget 截断（>50 行）。

**应对**：拆分 < 50 行，每个职责独立 method（见 [CLAUDE.md §必做](../../../CLAUDE.md)）

---

## B4 枚举值不影响搜索

**现象**：`enum X { A = 'aaa', B = 1, C = 'BBB' }` 的成员按 PascalCase 名字搜（`kind:enum_member name:A`），与值无关。

**应对**：枚举值用业务惯例（API / DB 值），名字用 PascalCase

---

## B5 嵌套函数不进 qualified_name 链

**现象**：方法内 `function inner() {}` 的 `inner` 不在 `Outer::inner` 链上（scope 追踪不全）。

**应对**：避免方法内嵌套函数，提取为 private method（见 B3）

---

## B6 箭头函数 class 字段正确索引为 method

**现象**：`onClick = () => {...}` 正常索引为 `ClassName::onClick` method 节点（HOF 包装也算）。

**应对**：无 —— 字段值是函数 → method 即可

---

## B7 装饰器工厂链只有最外层可见

**现象**：`@Foo(Bar(Baz()))` 的 `Bar(Baz())` 内部调用链不可见。

**应对**：装饰器嵌套 ≤ 2 层；超过的写为命名函数再装饰

---

## B8 泛型参数不进 FTS（但进 signature）

**现象**：`class Repo<T>` 的 `T` 不是 type 节点（`kind:type` 搜不到）。

**应对**：泛型用语义名（`TEntity` / `TId`），便于在 signature 中识别

---

## B9 JSX 组件名必须 PascalCase

**现象**：`orderForm()` 返回 JSX 仍是 function 节点，不是 component。

**应对**：组件名 PascalCase（`OrderForm`）→ 索引为 `kind:component`

---

## B10 导入 path alias 不影响搜索

**现象**：`@/utils` 解析正确，但 `imports` 边记录的是 alias 文本。

**应对**：搜索用 `path:` 过滤时用**真实路径**而非 alias

---

## B11 `as const` 字面量不进 type_of

**现象**：`const x = { ... } as const` 的字段类型不展开为可搜索类型。

**应对**：关键配置用 `interface` / `type` 显式声明；`as const` 只用于字面量数据

---

## B12 测试文件默认排除

**现象**：`__tests__/`、`/tests/` 默认不进索引。

**应对**：测试代码不影响业务搜索；spec-fixtures 用独立目录并配置 include

---

## B13 嵌套 namespace 层级正常

**现象**：`namespace A.B.C { class X }` → `qualified_name = A::B::C::X`（`::` 分隔）。

**应对**：用 ES 模块代替 namespace（更现代）；非要用 ≤ 3 层

---

## B14 IIFE 不创建独立 scope

**现象**：IIFE 包裹的内部函数可能被推到模块级，qualifier 链缺失。

**应对**：避免 IIFE 包裹关键函数；模块顶层声明

---

## B15 生成代码默认不进索引

**现象**：`generated/`、`dist/`、`openapi-typescript` 输出默认排除（取决于 ignore 配置）。

**应对**：生成代码放明确目录；不依赖生成代码作为业务关键路径的语义来源