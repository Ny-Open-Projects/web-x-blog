---
title: "[Q123] Django ORM 模型定义与常用字段"
date: 2026-11-17
categories: [PythonWeb后端]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q123 · Django ORM 模型定义与常用字段

> 难度：★★☆☆☆ | 标签：Django, ORM

**问**：如何定义 Django Model?一对一、一对多、多对多关系分别用什么字段？

**答**：模型继承 `models.Model`,每个字段映射数据库列，关系字段：外键 `ForeignKey`（一对多，多的那方持有）、`OneToOneField`（一对一）、`ManyToManyField`(多对多，Django 自动建中间表)；都要写 `on_delete` 策略(CASCADE/SET_NULL/PROTECT)。常用 `Meta` 控制 ordering 和表名，`__str__` 提供可读表示，`related_name` 定义反向查询名。

```python
# file: code/03_Web后端开发/q123_django_models.py
# 独立运行引导：不需要 django-admin 建工程；settings.configure + 就地建表，整段复制即可运行
try:
    import django
    from django.conf import settings
except ImportError:
    print("该题演示需要第三方库 django:pip install django,原理见正文")
    raise SystemExit(0)

settings.configure(
    DEBUG=True, SECRET_KEY="demo", USE_TZ=True,
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    # 本文件自己就是一个 app：模型类定义在 __main__ 里
    INSTALLED_APPS=["django.contrib.contenttypes", "django.contrib.auth", "__main__"],
)
django.setup()

from django.db import models

class Author(models.Model):
    name = models.CharField(max_length=50, unique=True)
    bio = models.TextField(blank=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name

class Book(models.Model):
    title = models.CharField(max_length=200)
    author = models.ForeignKey(Author, on_delete=models.CASCADE,
                               related_name='books')       # 一对多
    price = models.DecimalField(max_digits=8, decimal_places=2)
    tags = models.ManyToManyField('Tag', blank=True)        # 多对多
    created_at = models.DateTimeField(auto_now_add=True)

class Tag(models.Model):
    name = models.CharField(max_length=30, unique=True)

if __name__ == "__main__":
    from django.core.management import call_command
    from django.db import connection
    call_command("migrate", verbosity=0)                   # 内置 app 的表
    with connection.schema_editor() as editor:             # 本文件的模型没有 migrations，就地建表
        for m in (Author, Tag, Book):              # 建 Book 时会一并建多对多中间表
            editor.create_model(m)

    alice = Author.objects.create(name='alice', bio='hi')
    Author.objects.create(name='bob')
    book = Book.objects.create(title='Django 入门', author=alice, price='39.90')
    book.tags.add(Tag.objects.create(name='python'))

    print('author.books.all():', list(alice.books.values_list('title', flat=True)))   # 反向查询
    print('book.tags.all():', list(book.tags.values_list('name', flat=True)))         # 多对多查询
    print("Book.objects.filter(author__name='alice'):",
          list(Book.objects.filter(author__name='alice').values_list('price', flat=True)))  # 跨表双下划线
    print('Meta.ordering:', list(Author.objects.values_list('name', flat=True)))      # 默认按 name 排序
    assert list(Author.objects.values_list('name', flat=True)) == ['alice', 'bob']
```

**追问**：
- on_delete=PROTECT 什么时候用？业务上不允许删除被引用对象（如财务记录）;CASCADE 会连带删除，SET_NULL 要允许空值，选错就是数据事故。
- ManyToManyField 的 through 什么时候需要？关系本身带属性（订单-商品的数量、加入时间）时自定义中间表；纯关联用默认表。
- related_name 不写会怎样？默认 `<model>_set`,可读性差且重构易碎；显式命名是团队规范项。

## 背诵要点

- 模型继承 `models.Model`,三种关系字段：`ForeignKey` 一对多（多的那方持有）、`OneToOneField` 一对一、`ManyToManyField` 多对多（Django 自动建中间表）；关系字段都要写 `on_delete`(CASCADE/SET_NULL/PROTECT)。
- `Meta` 控制 ordering 与表名，`__str__` 提供可读表示，`related_name` 定义反向查询名(示例 `author.books.all()`)；不写默认 `<model>_set`。
- 跨表查询用双下划线(示例 `Book.objects.filter(author__name='alice')`)；关系带属性（如订单-商品数量）时 M2M 要 `through` 自定义中间表。

## 复盘追问

- on_delete=PROTECT 和 CASCADE 各适合什么业务，选错会怎样？
  提示：PROTECT 拦截被引用删除（财务记录）,CASCADE 连带删除；选错即数据事故。
- ManyToManyField 默认中间表和 through 中间表怎么选？
  提示：纯关联用默认表；关系本身带属性（数量、时间）必须 through。
