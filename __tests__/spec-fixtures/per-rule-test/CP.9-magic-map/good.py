# 正例：Python 显式 if/elif + 命名函数 —— codegraph 能追踪所有调用

class CommandHandler:
    def execute(self, action, data):
        if action == 'create':
            return self.create(data)
        elif action == 'update':
            return self.update(data)
        elif action == 'delete':
            return self.delete(data)

    def create(self, data):
        return 'created'

    def update(self, data):
        return 'updated'

    def delete(self, data):
        return 'deleted'