"""
反例 A14: Python Django 反模式

- 路由全部硬编码在 urls.py，无 namespace / include
- views 无类型注解（dynamic dispatch）
- 字符串 callback（apply / getattr）
- 装饰器链 > 2 层
"""

from django.urls import path
from django.http import HttpResponse, JsonResponse
from django.views.decorators.csrf import csrf_exempt


# views.py — 无类型注解，codegraph 看不到参数类型
@csrf_exempt
def list_orders(request):
    return JsonResponse({'orders': []})


@csrf_exempt
def create_order(request):
    return JsonResponse({'id': 'o-1'})


@csrf_exempt
def get_order(request, order_id):
    return JsonResponse({'id': order_id})


# 字符串 callback（apply / getattr）—— codegraph 看不到
def dispatch_action(action_name, *args):
    handler = getattr(views_module, action_name)  # 动态分发
    return handler(*args)


# urls.py — 全部硬编码，无 namespace，无 include
urlpatterns = [
    path('orders', list_orders, name='orders-list'),
    path('orders/create', create_order, name='orders-create'),
    path('orders/<order_id>', get_order, name='orders-detail'),
]
