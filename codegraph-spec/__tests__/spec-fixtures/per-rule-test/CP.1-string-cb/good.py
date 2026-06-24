# 正例：函数引用传递 —— codegraph 能建立 setup → cleanup 的 call 边

import threading


def setup():
    threading.Timer(5.0, cleanup).start()


def cleanup():
    pass