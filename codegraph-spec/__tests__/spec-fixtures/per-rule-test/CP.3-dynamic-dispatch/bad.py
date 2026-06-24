# 反例：Python 动态分发 —— handlers[name]() codegraph 完全看不到目标函数

handlers = {
    'create': lambda cmd: 'created',
    'update': lambda cmd: 'updated',
    'cancel': lambda cmd: 'cancelled',
}


def execute(cmd):
    # 字符串键查找 + 调用 — call 边不存在
    return handlers[cmd['type']](cmd)