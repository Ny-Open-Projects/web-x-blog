# -*- coding: utf-8 -*-
import sys, io
from datetime import datetime, timezone, timedelta

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

# server returned (captured during test):
london_ret = "2026-11-21 03:59:24"
la_ret = "2026-11-20 19:59:26"

# expected offsets in late November: London GMT = UTC+0, LA PST = UTC-8
fmt = "%Y-%m-%d %H:%M:%S"
l_dt = datetime.strptime(london_ret, fmt).replace(tzinfo=timezone(timedelta(hours=0)))
la_dt = datetime.strptime(la_ret, fmt).replace(tzinfo=timezone(timedelta(hours=-8)))
print("london as UTC:", l_dt.astimezone(timezone.utc).strftime(fmt))
print("la as UTC    :", la_dt.astimezone(timezone.utc).strftime(fmt))
diff = (la_dt - l_dt).total_seconds() / 3600
print("difference hours:", diff, "(expected -8)")
