---
title: "[Q129] DRF ViewSet 与 Router"
date: 2026-11-17
categories: [PythonWeb后端]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q129 · DRF ViewSet 与 Router

> 难度：★★☆☆☆ | 标签：DRF, ViewSet

**问**：ViewSet 相比 APIView 的优势是什么？Router 生成了哪些路由？

**答**：`ModelViewSet` 把 list/retrieve/create/update/partial_update/destroy 六个标准动作聚合到一个类，配合 `DefaultRouter` 自动生成 RESTful 路由表，代码量远低于逐个写 APIView;`@action` 装饰器追加自定义端点(如 `ViewSet` 上的 `down()`)。权限/过滤/分页通过类属性 `permission_classes/queryset` 声明，配合 `get_serializer_class()` 按动作切换序列化器。

```python
# file: code/03_Web后端开发/q129_drf_viewset.py
# 独立运行引导：不需要 django-admin 建工程；settings.configure + 就地建表，整段复制即可运行
try:
    import django
    from django.conf import settings
except ImportError:
    print("该题演示需要第三方库 django 与 djangorestframework:pip install django djangorestframework(正文已讲清原理,安装后可运行)")
    raise SystemExit(0)

settings.configure(
    DEBUG=True, SECRET_KEY="demo", USE_TZ=True, ALLOWED_HOSTS=["testserver"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    INSTALLED_APPS=["django.contrib.contenttypes", "django.contrib.auth", "rest_framework", "__main__"],
    ROOT_URLCONF="__main__",                               # urls 就写在本文件里
)
django.setup()

from django.db import models
from rest_framework import viewsets, routers, serializers
from rest_framework.decorators import action
from rest_framework.response import Response

class Book(models.Model):
    title = models.CharField(max_length=100)
    status = models.CharField(max_length=20, default='draft')

class BookSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = '__all__'

class BookViewSet(viewsets.ModelViewSet):
    queryset = Book.objects.all()
    serializer_class = BookSerializer

    @action(detail=True, methods=['post'])
    def publish(self, request, pk=None):
        book = self.get_object()
        book.status = 'published'
        book.save()
        return Response({'id': book.id, 'status': book.status})

# urls.py:
router = routers.DefaultRouter()
router.register(r'books', BookViewSet)
urlpatterns = router.urls
# 自动生成:
# GET    /books/        -> list
# POST   /books/        -> create
# GET    /books/{pk}/   -> retrieve
# PUT    /books/{pk}/   -> update
# PATCH  /books/{pk}/   -> partial_update
# DELETE /books/{pk}/   -> destroy
# POST   /books/{pk}/publish/ -> 自定义 action

if __name__ == "__main__":
    from django.core.management import call_command
    from django.db import connection
    from rest_framework.test import APIClient
    call_command("migrate", verbosity=0)
    with connection.schema_editor() as editor:
        editor.create_model(Book)
    client = APIClient()
    book = Book.objects.create(title='DRF 入门')
    print('GET    /books/           ->', client.get('/books/').status_code, '(list)')
    print('POST   /books/           ->', client.post('/books/', {'title': '新书'}, format='json').status_code, '(create)')
    print('GET    /books/{pk}/      ->', client.get(f'/books/{book.id}/').json(), '(retrieve)')
    print('PATCH  /books/{pk}/      ->', client.patch(f'/books/{book.id}/', {'title': '改名'}, format='json').json()['title'], '(partial_update)')
    print('DELETE /books/{pk}/      ->', client.delete(f'/books/{book.id}/').status_code, '(destroy)')
    other = Book.objects.get()
    other.refresh_from_db()
    print('POST   /books/{pk}/publish/ ->', client.post(f'/books/{other.id}/publish/').json(), '(自定义 action)')
    other.refresh_from_db()                              # 视图改的是数据库里的那一行
    assert not Book.objects.filter(pk=book.id).exists() and other.status == 'published'
```

**追问**：
- ViewSet 和 APIView 怎么选？标准 CRUD + Router 自动路由用 ViewSet；非标准端点、需要完全控制方法映射用 APIView。
- @action(detail=False) 是什么意思？作用于集合级(`GET /users/active`),detail=True 作用于单个对象(`POST /users/42/down`)。
- get_serializer_class 的常见用法？按 self.action 返回不同序列化器：list 用简版、create 用完整版，避免一个 serializer 包打天下。

## 背诵要点

- `ModelViewSet` 聚合 list/retrieve/create/update/partial_update/destroy 六个标准动作，配 `DefaultRouter` 自动生成 RESTful 路由表，代码量远低于逐个写 APIView。
- DefaultRouter 生成的路由：`GET/POST /books/`、`GET/PUT/PATCH/DELETE /books/{pk}/` 六条标准路由，`@action` 追加自定义端点(示例 `POST /books/{pk}/publish/`)。
- `detail=False` 作用于集合级(`GET /users/active`),`detail=True` 作用于单个对象；`get_serializer_class()` 按 `self.action` 切换序列化器，避免一个 serializer 包打天下。

## 复盘追问

- ViewSet 和 APIView 的选型分界线在哪？
  提示：标准 CRUD + 自动路由用 ViewSet；非标准端点、完全控制方法映射用 APIView。
- 六个标准动作分别映射到哪些 HTTP 方法与 URL?
  提示：list/retrieve 走 GET,create 走 POST,update/partial_update 走 PUT/PATCH,destroy 走 DELETE。
