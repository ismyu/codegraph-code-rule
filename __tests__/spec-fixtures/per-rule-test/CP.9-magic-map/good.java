// 正例：Java switch + 命名方法 —— codegraph 能追踪所有调用

public class Good {
  public String execute(String type) {
    switch (type) {
      case "create": return create();
      case "update": return update();
      case "delete": return delete();
      default: throw new IllegalArgumentException(type);
    }
  }

  private String create() { return "created"; }
  private String update() { return "updated"; }
  private String delete() { return "deleted"; }
}