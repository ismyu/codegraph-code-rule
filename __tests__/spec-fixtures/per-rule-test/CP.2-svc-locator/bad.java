// 反例：Java 静态服务定位器 —— codegraph 看不到类间依赖

class BadDb {
  String query(String sql) { return null; }
}

class BadCache {
  void set(String k, Object v) {}
}

class ServiceLocator {
  static BadDb db = new BadDb();
  static BadCache cache = new BadCache();
}

public class BadUserService {
  public String getUser(String id) {
    // 通过静态字段访问 — codegraph 看到的边不经过 BadUserService
    ServiceLocator.db.query("SELECT * FROM users WHERE id=" + id);
    ServiceLocator.cache.set(id, "cached");
    return null;
  }
}