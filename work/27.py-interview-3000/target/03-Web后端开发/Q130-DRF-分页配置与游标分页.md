---
title: "[Q130] DRF 分页配置与游标分页"
date: 2026-11-17
categories: [PythonWeb后端]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q130 · DRF 分页配置与游标分页

> 难度：★★☆☆☆ | 标签：DRF，分页

**问**：DRF 有哪几种分页方式？深度分页问题怎么解决？

**答**：内置三种：`PageNumberPagination`(`?page=2&size=10`,实现简单但大偏移量查询慢)、`LimitOffsetPagination`(`?limit=&offset=`,灵活但同样受深分页拖累)、`CursorPagination`（基于游标如 created_at+id，只能顺序翻页但性能稳定，适合信息流）。全局用 `DEFAULT_PAGINATION_CLASS`,也可自定义分页类调整 page_size_query_param、max_page_size 防止拉全量。深分页本质靠「游标 + 索引」或限制最大页码解决。

```python
# file: code/03_Web后端开发/q130_drf_pagination.py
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
    ROOT_URLCONF="__main__",
)
django.setup()

from django.db import models
from rest_framework import routers, serializers, viewsets
from rest_framework.pagination import PageNumberPagination, CursorPagination
from rest_framework.test import APIRequestFactory, APIClient

class Article(models.Model):
    title = models.CharField(max_length=100)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']      # 有序是分页一致性的前提

class ArticleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Article
        fields = '__all__'

class StandardPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'size'      # ?size=20 动态页大小
    max_page_size = 100                 # 上限防滥用

class FeedCursorPagination(CursorPagination):
    page_size = 20
    ordering = '-created_at'            # 游标基于该排序键

class ArticleViewSet(viewsets.ModelViewSet):
    queryset = Article.objects.all()
    serializer_class = ArticleSerializer
    pagination_class = StandardPagination

router = routers.DefaultRouter()
router.register(r'articles', ArticleViewSet)
urlpatterns = router.urls

if __name__ == "__main__":
    from django.core.management import call_command
    from django.db import connection
    call_command("migrate", verbosity=0)
    with connection.schema_editor() as editor:
        editor.create_model(Article)
    Article.objects.bulk_create([Article(title=f'article-{i:03d}') for i in range(135)])

    client = APIClient()
    page1 = client.get('/articles/').json()
    # 响应: {"count": 135, "next": "...?page=2", "previous": null, "results": [...]}
    print('第 1 页: count=%s next=%s previous=%s 本页 %d 条' % (page1['count'], page1['next'], page1['previous'], len(page1['results'])))
    page2 = client.get('/articles/?page=2').json()
    print('第 2 页: 本页', len(page2['results']), '条')
    capped = client.get('/articles/?size=5000').json()    # 请求 5000，被 max_page_size 截到 100
    print('?size=5000 实际每页:', len(capped['results']))
    assert page1['count'] == 135 and len(page1['results']) == 10 and len(capped['results']) == 100

    # 游标分页：按 -created_at 翻页，翻页期间的新增/删除不会造成重复或漏条
    from rest_framework.request import Request
    paginator = FeedCursorPagination()
    request = Request(APIRequestFactory().get('/feed/'))   # 分页器需要 DRF 的 Request（有 query_params）
    first = paginator.paginate_queryset(Article.objects.all(), request)
    print('游标分页首页:', len(first), '条 | next:', (paginator.get_next_link() or '')[:48] + '...')
    assert len(first) == 20 and paginator.get_next_link()
```

**追问**：
- 为什么 CursorPagination 性能稳定？基于有序唯一游标（如 created_at+id）做范围查询，翻页不随 offset 增长变慢；代价是只能顺序翻、不能跳页。
- 怎么防止 page_size 拉全量？分页类里设 max_page_size，超限强制截断；漏配的接口会被一次循环翻页拖垮。
- 深分页的数据库侧解法？延迟关联/游标（见 Q184）,`LIMIT 100000,20` 之前必须先想到游标化改造。

## 背诵要点

- DRF 分页：`PageNumberPagination`（`?page=2&size=10`，大偏移慢）、`CursorPagination`（created_at+id 游标，只能顺序翻但稳定）。
- 自定义分页类控制 `page_size_query_param` 动态页大小与 `max_page_size` 上限（示例 page_size=10、max=100）防拉全量；全局走 `DEFAULT_PAGINATION_CLASS`。
- 深分页本质解法是「游标 + 索引」或限制最大页码；`LIMIT 100000,20` 之前先想游标化改造。

## 复盘追问

- CursorPagination 为什么不能跳页、代价换来什么？
  提示：游标是有序唯一键的范围查询，只能顺序翻；换来翻页性能不随 offset 增长变慢。
- 漏配 max_page_size 的接口会怎么被打挂？
  提示：客户端一次循环翻页拉全量，数据库与带宽被拖垮。
