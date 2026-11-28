# -*- coding: utf-8 -*-
"""Reproduce Chroma `where` filter semantics with pure stdlib (Python 3.7).

The 3 docs and their metadata mirror the course example:
  ids id1/id2/id3, metadata {chapter, verse}, plus a text field for
  where_document {"$contains": ...} demo.
"""
DOCS = [
    {"id": "id1", "text": u"向量数据库的索引技术详解", "chapter": 3, "verse": 16},
    {"id": "id2", "text": u"员工年假制度说明", "chapter": 4, "verse": 5},
    {"id": "id3", "text": u"索引优化的常用方法", "chapter": 12, "verse": 5},
]

OPS = {
    "$eq": lambda a, b: a == b,
    "$ne": lambda a, b: a != b,
    "$gt": lambda a, b: a > b,
    "$gte": lambda a, b: a >= b,
    "$lt": lambda a, b: a < b,
    "$lte": lambda a, b: a <= b,
}


def eval_leaf(meta, cond):
    """cond example: {"chapter": {"$lt": 10}} -> all operators must hold."""
    for key, ops in cond.items():
        val = meta[key]
        for sym, target in ops.items():
            if not OPS[sym](val, target):
                return False
    return True


def eval_where(meta, where):
    """Support $and / $or combinators and plain operator conditions."""
    if "$and" in where:
        return all(eval_where(meta, w) for w in where["$and"])
    if "$or" in where:
        return any(eval_where(meta, w) for w in where["$or"])
    return eval_leaf(meta, where)


def filtered_ids(where=None, contains=None):
    out = []
    for d in DOCS:
        if where is not None and not eval_where(d, where):
            continue
        if contains is not None and contains not in d["text"]:
            continue
        out.append(d["id"])
    return out


if __name__ == "__main__":
    print("initial collection:", [(d["id"], d["chapter"], d["verse"]) for d in DOCS])
    print()
    print("where={\"chapter\": {\"$lt\": 10}}                 ->", filtered_ids(where={"chapter": {"$lt": 10}}))
    print("where={\"verse\": {\"$eq\": 5}}                    ->", filtered_ids(where={"verse": {"$eq": 5}}))
    print("where={\"$and\": [chapter<10, verse=5]}          ->",
          filtered_ids(where={"$and": [{"chapter": {"$lt": 10}}, {"verse": {"$eq": 5}}]}))
    print("where={\"$or\": [chapter>10, verse<10]}          ->",
          filtered_ids(where={"$or": [{"chapter": {"$gt": 10}}, {"verse": {"$lt": 10}}]}))
    print("where_document={\"$contains\": \"索引\"}           ->", filtered_ids(contains=u"索引"))
