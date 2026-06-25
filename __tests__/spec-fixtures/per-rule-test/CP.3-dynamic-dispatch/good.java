// 正例：Java switch 分发 —— codegraph 能建立 execute → 每个 case 方法的边

public class Good {
  public String execute(String type, Object data) {
    switch (type) {
      case "create": return create(data);
      case "update": return update(data);
      case "delete": return delete(data);
      default: throw new IllegalArgumentException(type);
    }
  }

  private String create(Object data) { return "created"; }
  private String update(Object data) { return "updated"; }
  private String delete(Object data) { return "deleted"; }
}