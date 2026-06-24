# 正例：Python 显式依赖注入 —— codegraph 能建立 UserService → Db / Cache 的边

class Db:
    def query(self, sql):
        return None

class Cache:
    def set(self, k, v):
        pass


class UserService:
    def __init__(self, db: Db, cache: Cache):
        self.db = db
        self.cache = cache

    def get_user(self, user_id: str):
        self.db.query(f'SELECT * FROM users WHERE id={user_id}')
        self.cache.set(user_id, 'cached')
        return None