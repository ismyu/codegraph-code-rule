"""
正例: Django apps/ 目录结构 + namespace + include + 显式类型注解
"""

from typing import Optional
from django.urls import path, include
from django.http import HttpRequest, JsonResponse
from django.views.decorators.csrf import csrf_exempt


# views.py — 显式类型注解，codegraph 能推断参数类型
@csrf_exempt
def list_orders(request: HttpRequest) -> JsonResponse:
    return JsonResponse({'orders': []})


@csrf_exempt
def create_order(request: HttpRequest) -> JsonResponse:
    return JsonResponse({'id': 'o-1'})


@csrf_exempt
def get_order(request: HttpRequest, order_id: str) -> JsonResponse:
    return JsonResponse({'id': order_id})


# 显式 service locator（注入），不用 getattr
class OrderService:
    def list_orders(self) -> JsonResponse:
        return JsonResponse({'orders': []})


# urls.py — 用 namespace + include
app_name = 'orders'  # namespace，让 qualified_name 带上 'orders::'

urlpatterns = [
    path('', list_orders, name='list'),
    path('create', create_order, name='create'),
    path('<str:order_id>', get_order, name='detail'),
]
