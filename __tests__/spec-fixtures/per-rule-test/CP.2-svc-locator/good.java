// 正例：Java 显式构造函数注入 —— codegraph 能建立 UserService → Db / Cache 的边

class Db {
  String query(String sql) { return null; }
}

class Cache {
  void set(String k, Object v) {}
}

public class GoodUserService {
  private final Db db;
  private final Cache cache;

  public GoodUserService(Db db, Cache cache) {
    this.db = db;
    this.cache = cache;
  }

  public String getUser(String id) {
    db.query("SELECT * FROM users WHERE id=" + id);
    cache.set(id, "cached");
    return null;
  }
}