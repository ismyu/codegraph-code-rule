# 反例：Python 字符串 callback —— codegraph 看到字符串但看不到目标函数
# Timer 调度的字符串函数名 — 索引里只能看到字符串字面量

import threading


def setup():
    # 字符串 'cleanup' 不被追踪为对 cleanup 的引用
    threading.Timer(5.0, 'cleanup').start()


def cleanup():
    pass