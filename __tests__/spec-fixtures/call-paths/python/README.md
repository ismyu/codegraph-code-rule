# call-paths/python — Django 反模式

> 覆盖规则：[`05-call-paths.md §5.5 路由声明`](../../../codegraph-spec/docs/05-call-paths.md)、[`04-type-system.md §4.7 Python 类型注解`](../../../codegraph-spec/docs/04-type-system.md)

## 现象

Python Django 项目两个常见反模式：
1. **无类型注解**：view 函数签名是 `(request)`，codegraph 看不到参数和返回类型
2. **字符串 callback / 动态分发**：`getattr(module, action_name)` 切断调用追踪
3. **路由硬编码**：所有 path() 集中在一个文件，无 namespace / include

## 验证方法

```bash
# bad
mkdir -p /tmp/cg-py-bad && cp bad.py /tmp/cg-py-bad/index.py
cd /tmp/cg-py-bad && CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init && codegraph index

# good
mkdir -p /tmp/cg-py-good && cp good.py /tmp/cg-py-good/index.py
cd /tmp/cg-py-good && CODEGRAPH_ALLOW_UNSAFE_NODE=1 codegraph init && codegraph index
```

## 实测结果

| 查询 | bad.py | good.py |
|---|---|---|
| `list_orders` signature | `(request)` | `(request: HttpRequest) -> JsonResponse` |
| `codegraph_node get_order` | `(request, order_id)` | `(request: HttpRequest, order_id: str) -> JsonResponse` |
| 节点数 | 9 | 12 |
| `kind:route` | ❌ 0（codegraph 不识别 Django urlpatterns） | ❌ 0 |
| `urlpatterns` 类型 | variable | variable |

## 关键边界

⚠️ **codegraph 当前不把 Django `urlpatterns` 识别为 route 节点**。它们只是 `variable` 节点。Express / FastAPI / Hono 才有完整的 `kind:route` 提取。

这意味着：
- agent 搜 `kind:route` 在 Django 项目里**找不到任何结果**
- agent 必须通过 `codegraph_search "name:urlpatterns"` 或读 `urls.py` 找路由

## 规范要点

### Python 类型注解（必须）

```python
# ❌ 反例
def list_orders(request):
    return JsonResponse({...})

# ✅ 正例
def list_orders(request: HttpRequest) -> JsonResponse:
    return JsonResponse({...})
```

agent 拿到的 signature 完全不同：
- `(request)` → "看到 request 但不知道类型"
- `(request: HttpRequest) -> JsonResponse` → "看完整接口"

### Django 路由（建议）

```python
# ❌ 反例：所有路由一个文件
# urls.py
urlpatterns = [
    path('orders', ...),
    path('users', ...),
    path('payments', ...),
]

# ✅ 正例：分 app，用 include
# orders/urls.py
app_name = 'orders'
urlpatterns = [...]

# project/urls.py
urlpatterns = [
    path('orders/', include('orders.urls')),
    path('users/', include('users.urls')),
]
```

虽然 codegraph 不把 urlpatterns 识别为 route，**namespace 仍有助于人类和 agent 理解路由归属**。

### 避免动态分发

```python
# ❌ 反例
handler = getattr(module, action_name)
handler(*args)

# ✅ 正例
class ActionRegistry:
    @staticmethod
    def list_orders(): ...
    @staticmethod
    def create_order(): ...

ActionRegistry[action_name](*args)  # 静态索引
# 或直接 dispatch table
DISPATCH = {'list': list_orders, 'create': create_order}
```

## 验证脚本

```bash
node ../../../codegraph-spec/scripts/verify-spec.mjs src/ --rules=any-usage,dynamic-method-call
# 检测 Python 项目里：缺类型注解、动态分发
```
