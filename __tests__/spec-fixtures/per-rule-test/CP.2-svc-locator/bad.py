# 反例：Python 全局服务定位器 —— codegraph 看不到类间依赖

class Db:
    def query(self, sql):
        return None

class Cache:
    def set(self, k, v):
        pass

# 全局对象，类间依赖被切断
Services = {
    'db': Db(),
    'cache': Cache(),
}


class UserService:
    def get_user(self, user_id):
        # 通过字符串键访问全局对象 — call 边无法建立
        Services['db'].query(f'SELECT * FROM users WHERE id={user_id}')
        Services['cache'].set(user_id, 'cached')
        return None