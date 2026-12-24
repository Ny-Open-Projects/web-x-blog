#!/usr/bin/env python3
"""
模块配额接力 · 自动点击「立即运行」守护脚本

作用：检测当前批次完成（CHAIN.md 台账新增一行），立即点击对话卡片上的
      「立即运行」按钮，触发下一批，避免等 automation 的 +4 分钟定时。

依赖：/usr/local/bin/python3（已带 numpy/PIL/scipy）

用法：
  # 1) 先 dry-run：确认能在屏幕上定位到「立即运行」按钮（不点击）
  python3 ai/scripts/auto_click_run.py --dry-run

  # 2) 正式运行（前台，Ctrl-C 停止）
  python3 ai/scripts/auto_click_run.py

  # 3) 后台运行
  nohup python3 ai/scripts/auto_click_run.py >/tmp/auto_click_run.log 2>&1 &

注意：
  - 必须在有图形会话权限的终端里运行（用户自己的登录会话），
    否则 CGEventPost 无法注入鼠标事件。
  - 「立即运行」按钮需处于可见状态；脚本每次点击前会重新截图定位。
  - CHAIN.md 状态变为 stopped 时脚本自动退出（收官）。
"""
import argparse
import ctypes
import ctypes.util
import os
import re
import sys
import time
from datetime import datetime

import numpy as np
from PIL import Image
from scipy.signal import fftconvolve

ROOT = "/Users/Wang/Code/github/web-x-blog"
CHAIN = os.path.join(ROOT, "ai/state/chain-quota-fill/CHAIN.md")
TEMPLATE = os.path.join(ROOT, "ai/scripts/auto_click_btn.png")
LOCK = "/tmp/auto_click_run.lock"
LOG = "/tmp/auto_click_run.log"

POLL = 5            # 轮询间隔（秒）
MATCH_THRESH = 0.95  # 模板匹配阈值


def log(msg):
    line = f"[{datetime.now():%H:%M:%S}] {msg}"
    print(line, flush=True)
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(line + "\n")


def ledger_count():
    """台账数据行数（| 数字 | 开头的行）。"""
    n = 0
    with open(CHAIN, encoding="utf-8") as f:
        for ln in f:
            if re.match(r"^\|\s*\d+\s*\|", ln):
                n += 1
    return n


def chain_status():
    with open(CHAIN, encoding="utf-8") as f:
        for ln in f:
            m = re.match(r"^\|\s*状态\s*\|\s*`?(\w+)`?\s*\|", ln)
            if m:
                return m.group(1)
    return "unknown"


def screenshot():
    import subprocess
    tmp = "/tmp/auto_click_shot.png"
    subprocess.run(["screencapture", "-x", tmp], check=True, timeout=15)
    return Image.open(tmp).convert("RGB")


def find_button(screen, tpl, screen_scale=1.0):
    """返回按钮中心 (x, y) 像素坐标（按 screen_scale 换算），找不到返回 None。
    screen_scale: 截图像素 / 逻辑点。screencapture 输出为 2.0，普通截图为 1.0。"""
    sw, sh = screen.size
    tw, th = tpl.size
    scr = np.asarray(screen.convert("L")).astype(np.float64)  # 灰度 (H, W)
    best = None
    # 尝试多尺度（应对窗口缩放/对话渲染差异）：screen_px = logical_pt * scale
    for scale in (2.0, 1.0):
        ew, eh = int(round(tw * scale)), int(round(th * scale))
        if ew > sw or eh > sh or ew < 8 or eh < 8:
            continue
        t = np.asarray(tpl.convert("L").resize((ew, eh))).astype(np.float64)
        tc = t - t.mean()
        # NCC = corr(screen, tc) / sqrt(local_var_sum * sum(tc^2)) -> [-1,1]
        num = fftconvolve(scr, tc[::-1, ::-1], mode="valid")
        win = np.ones((eh, ew)) / (eh * ew)
        lm = fftconvolve(scr, win, mode="valid")
        lsq = fftconvolve(scr * scr, win, mode="valid")
        lvar = np.maximum((lsq - lm * lm) * (eh * ew), 1e-9)
        score = num / np.sqrt(lvar * float((tc ** 2).sum()))
        idx = np.unravel_index(np.argmax(score), score.shape)
        val = float(score[idx])
        if best is None or val > best[0]:
            px = idx[1] + ew / 2      # 截图中心 x（像素）
            py = idx[0] + eh / 2      # 截图中心 y（像素）
            # 换算为逻辑点坐标（CGEvent 用逻辑点）
            best = (val, px / screen_scale, py / screen_scale)
    if best and best[0] >= MATCH_THRESH:
        return best[1], best[2], best[0]
    return None


def click(x, y):
    cg = ctypes.CDLL(ctypes.util.find_library("CoreGraphics"))
    cg.CGEventCreate.restype = ctypes.c_void_p
    cg.CGEventCreateMouseEvent.restype = ctypes.c_void_p
    cg.CGEventCreateMouseEvent.argtypes = [ctypes.c_void_p, ctypes.c_int,
                                            ctypes.c_double, ctypes.c_double, ctypes.c_int]
    cg.CGEventPost.argtypes = [ctypes.c_int, ctypes.c_void_p]
    kHID, LEFT, MOVED, DOWN, UP = 0, 0, 5, 1, 2
    cg.CGEventPost(kHID, cg.CGEventCreateMouseEvent(None, MOVED, x, y, LEFT))
    time.sleep(0.15)
    cg.CGEventPost(kHID, cg.CGEventCreateMouseEvent(None, DOWN, x, y, LEFT))
    time.sleep(0.12)
    cg.CGEventPost(kHID, cg.CGEventCreateMouseEvent(None, UP, x, y, LEFT))
    time.sleep(0.2)


def acquire_lock():
    if os.path.exists(LOCK):
        with open(LOCK) as f:
            pid = f.read().strip()
        if pid.isdigit() and os.path.exists(f"/proc/{pid}"):
            return False
        # macOS 无 /proc，用 kill -0
        import subprocess
        if subprocess.run(["kill", "-0", pid], capture_output=True).returncode == 0:
            return False
    with open(LOCK, "w") as f:
        f.write(str(os.getpid()))
    return True


def release_lock():
    if os.path.exists(LOCK):
        os.remove(LOCK)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="只定位并打印坐标，不点击")
    ap.add_argument("--once", action="store_true", help="只检测/点击一次后退出")
    args = ap.parse_args()

    if not args.dry_run and not acquire_lock():
        log("已有实例在运行，退出。")
        sys.exit(1)

    tpl = Image.open(TEMPLATE).convert("RGB")
    baseline = ledger_count()
    log(f"启动。当前台账 {baseline} 批，状态 {chain_status()}，dry-run={args.dry_run}")

    try:
        while True:
            status = chain_status()
            if status == "stopped":
                log("链已收官（stopped），退出。")
                break

            now = ledger_count()
            if now > baseline:
                log(f"检测到新批次完成：台账 {baseline} -> {now}，准备点击「立即运行」。")
                # 等界面稳定
                time.sleep(2)
                try:
                    screen = screenshot()
                    found = find_button(screen, tpl, screen_scale=2.0)
                except Exception as e:
                    log(f"截图/定位失败：{e}")
                    found = None
                if found:
                    x, y, score = found
                    log(f"定位到按钮：逻辑坐标 ({x:.0f}, {y:.0f})，匹配度 {score:.3f}")
                    if args.dry_run:
                        log("dry-run：跳过点击。")
                    else:
                        click(x, y)
                        log("已点击「立即运行」。")
                    baseline = now
                    if args.once:
                        break
                else:
                    log("未定位到按钮（可能被遮挡/不在视野），下轮重试。")
                    # baseline 不更新，下轮继续尝试
            else:
                if args.dry_run:
                    # dry-run 模式下首轮就定位一次给用户看
                    try:
                        found = find_button(screenshot(), tpl, screen_scale=2.0)
                        if found:
                            log(f"dry-run 定位：({found[0]:.0f}, {found[1]:.0f}) score={found[2]:.3f}")
                        else:
                            log("dry-run：当前屏幕未找到按钮，请让对话卡片可见。")
                    except Exception as e:
                        log(f"dry-run 定位异常：{e}")
                    break
                time.sleep(POLL)
    except KeyboardInterrupt:
        log("收到 Ctrl-C，退出。")
    finally:
        release_lock()


if __name__ == "__main__":
    main()
