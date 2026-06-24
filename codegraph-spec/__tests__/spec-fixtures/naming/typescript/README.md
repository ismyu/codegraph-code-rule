# 测试：命名规范（TypeScript）

## 验证方法

```bash
# 1. 初始化 codegraph
cd __tests__/spec-fixtures/naming/typescript
codegraph init
codegraph index

# 2. 反例（bad.ts）查询 — 应返回模糊/缺失/低相关性
codegraph search "kind:function name:findById"
# 期望：找不到或返回 default export 聚合对象
# 原因：export default {} 是匿名，codegraph 不会为内部成员生成清晰的 method 节点

codegraph search "kind:function name:processUserRegistration"
# 期望：找不到
# 原因：反例只有缩写 procUR，没有完整命名

codegraph search "kind:enum_member name:Confirmed"
# 期望：返回 OrderStatus::Confirmed 或 OrderStatus::CONFIRMED（取决于大小写规范化）
# 注意：反例混用命名风格可能导致 enum_member 节点命名奇怪

# 3. 正例（good.ts）查询 — 应返回精确节点
codegraph search "kind:method name:findById"
# 期望：返回 2 个精确节点
#   - UserService::findById
#   - OrderService::findById
# qualified_name 清晰，搜索歧义由 namespace 解决

codegraph search "kind:function name:processUserRegistration"
# 期望：1 个精确节点，qualified_name: processUserRegistration

codegraph search "kind:enum_member name:Pending"
# 期望：返回 OrderStatus::Pending

# 4. 对比同一查询在两个文件的返回数与相关性
```

## 预期结论

| 查询 | bad.ts | good.ts |
|---|---|---|
| `name:findById` | 0 / 模糊（匿名聚合） | 2 / 精确（UserService + OrderService） |
| `name:processUserRegistration` | 0（只有缩写） | 1 / 精确 |
| `name:Confirmed` | 模糊（大小写混用） | 1 / 精确 |
| `name:applyDiscount` | 0（用 `apply`） | 1 / 精确 |
| `setTimeout(handler)` | 字符串引用不可追踪 | 引用清晰 |

## 验证脚本（自动化）

```bash
# 在 __tests__/spec-fixtures/naming/typescript/ 下

# 临时切换到 bad.ts 作为唯一源
mkdir -p tmp_bad && cp bad.ts tmp_bad/index.ts
cd tmp_bad
codegraph init --force 2>/dev/null
codegraph index 2>/dev/null
RESULT_BAD=$(codegraph search "kind:method name:findById" 2>&1 | wc -l)
cd .. && rm -rf tmp_bad

# 临时切换到 good.ts
mkdir -p tmp_good && cp good.ts tmp_good/index.ts
cd tmp_good
codegraph init --force 2>/dev/null
codegraph index 2>/dev/null
RESULT_GOOD=$(codegraph search "kind:method name:findById" 2>&1 | wc -l)
cd .. && rm -rf tmp_good

echo "Bad: $RESULT_BAD lines, Good: $RESULT_GOOD lines"
# 预期 Good 远多于 Bad（或 Bad 完全没有 method 节点）
```

## 覆盖的规则

- 规则 1.1（命名空间完整）
- 规则 1.2（同名类成员区分）
- 规则 1.3（搜索友好标识符）
- 规则 1.4（命名风格一致）
- 规则 1.5（参数语义化）
- 规则 1.7（不用字符串引用函数）