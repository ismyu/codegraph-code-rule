# 反例：Python 魔法字符串映射派发 —— {"create": fn, "update": fn}[cmd.type]()

# 全局 lambda map
COMMANDS = {
    'create': lambda data: 'created',
    'update': lambda data: 'updated',
    'cancel': lambda data: 'cancelled',
}


def execute(cmd):
    # dict 字面量 [string_key] 直接调用 — 完全不可见
    return COMMANDS[cmd['type']](cmd)