# Python 特定规则

> 通用规则见 [`CLAUDE.md`](../../../CLAUDE.md)，本文件只列 Python 特有。
> 适用：Python 3.x + Django / Flask / FastAPI / Pydantic / SQLAlchemy。

---

## PY.1 类型注解必须

| ❌ 错 | ✅ 对 |
|---|---|
| `def find_user_by_id(user_id): ...` | `def find_user_by_id(user_id: str) -> Optional[User]: ...` |

无注解 → `signature` 字段空 → FTS 搜"返回 User 的函数"召回失败。

```python
from typing import Optional, List

def find_user_by_id(user_id: str) -> Optional[User]:
    return repository.find_by_id(user_id)

def list_active_users() -> List[User]:
    return [u for u in users if u.is_active]
```

---

## PY.2 公共方法无下划线前缀

| ❌ 错 | ✅ 对 |
|---|---|
| `def some_helper(self, x):` （实际私有） | `def _some_helper(self, x: int):` |

下划线是约定私有，公共 API 名字暴露领域语义。

---

## PY.3 Django 路由显式

| ❌ 错 | ✅ 对 |
|---|---|
| `url(r'^orders/(?P<id>\d+)$', 'app.views.get_order')` | `path('orders/<int:order_id>', views.get_order, name='get_order')` |

`urlpatterns` 列表里的 `path()` 是约定入口，codegraph 识别为 `route`。

```python
# urls.py
urlpatterns = [
    path('orders/<int:order_id>', views.get_order, name='get_order'),
    path('orders', views.list_orders, name='list_orders'),
]
```

---

## PY.4 FastAPI 装饰器路由

| ❌ 错 | ✅ 对 |
|---|---|
| `app.router.add_route('/orders', 'create_order', methods=['POST'])` | `@app.post('/orders', response_model=OrderResponse)` |

```python
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI()

class CreateOrderRequest(BaseModel):
    user_id: str
    items: list[CartItem]

@app.post('/orders', response_model=OrderResponse)
async def create_order(req: CreateOrderRequest) -> OrderResponse:
    order = await service.create(req)
    return OrderResponse(id=order.id, status=order.status)
```

---

## PY.5 避免 `*args, **kwargs` 滥用

| ❌ 错 | ✅ 对 |
|---|---|
| `def do_something(*args, **kwargs): ...` | `def log_event(level: str, message: str, *tags: str): ...` |

变参让 `signature` 模糊，FTS 召回差。

---

## PY.6 避免模块级副作用

| ❌ 错 | ✅ 对 |
|---|---|
| `current_user = None`<br>`def login(user):`<br>`&nbsp;&nbsp;global current_user` | 常量：`DEFAULT_TIMEOUT = 30` |

模块级可变状态 + `global` 让数据流不可见。

---

## PY.7 避免动态属性

| ❌ 错 | ✅ 对 |
|---|---|
| `def get_attr(obj, key): return obj[key]` | `@dataclass class User: id: str` |
| `getattr(obj, name)()` | 静态 `obj.name` |

完全不可见。

---

## PY.8 用 `Protocol` 显式接口

| ❌ 错 | ✅ 对 |
|---|---|
| `class PostgresUserRepository:`<br>`&nbsp;&nbsp;def find_by_id(self, user_id): ...` | `class Repository(Protocol):`<br>`&nbsp;&nbsp;def find_by_id(self, entity_id: str): ...`<br>`class PostgresUserRepository:`（实现 Protocol） |

Python 是鸭子类型，但 `Protocol` 提供结构化契约，codegraph 能识别 `implements` 边。

---

## PY.9 async 函数显式返回类型

| ❌ 错 | ✅ 对 |
|---|---|
| `async def fetch_user(user_id): ...` | `async def fetch_user(user_id: str) -> User: ...` |

无返回类型 → 异步函数签名降级。

---

## PY.10 避免 `eval` / `exec`

| ❌ 错 | ✅ 对 |
|---|---|
| `result = eval(expr)` | `result = ast.literal_eval(expr)` |

完全不可见。

---

## 常见问题

**Q: `# type: ignore` 影响搜索？**
A: 是。codegraph 看到 `# type: ignore` 注释时忽略类型，建议修类型。

**Q: dataclass 怎么索引？**
A: 仍识别为 `kind:class`；字段识别为 `kind:property` 边。

**Q: `from x import *` 影响？**
A: 是。通配导入的符号不进 qualified_name 链。

**Q: Django CBV (class-based view)？**
A: `ListView` / `DetailView` 等基类的方法不会被独立索引；用 `path('x', MyView.as_view())` 时 MyView 类节点可见。
