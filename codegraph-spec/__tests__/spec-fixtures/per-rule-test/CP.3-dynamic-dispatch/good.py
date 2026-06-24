# 正例：Python 显式 if/elif 分发 —— codegraph 能建立 execute → 每个 action 的边

def execute(cmd):
    if cmd['type'] == 'create':
        return create(cmd)
    elif cmd['type'] == 'update':
        return update(cmd)
    elif cmd['type'] == 'cancel':
        return cancel(cmd)


def create(cmd):
    return 'created'


def update(cmd):
    return 'updated'


def cancel(cmd):
    return 'cancelled'