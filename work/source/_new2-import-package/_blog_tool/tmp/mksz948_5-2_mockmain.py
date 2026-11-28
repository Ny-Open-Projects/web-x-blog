# -*- coding: utf-8 -*-
"""Standalone mock server runner (blocks forever)."""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_5_2_mock import start_mock
start_mock(28891)
print("mock up on 28891")
sys.stdout.flush()
while True:
    time.sleep(5)
