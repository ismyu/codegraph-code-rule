// 反例：Java Map + lambda 字符串键派发 —— codegraph 看不到 map.get(cmd) 的目标

import java.util.HashMap;
import java.util.Map;
import java.util.function.Function;

public class Bad {
  interface Cmd {
    String getType();
  }

  private static final Map<String, Function<Cmd, String>> handlers = new HashMap<>();
  static {
    handlers.put("create", cmd -> "created");
    handlers.put("update", cmd -> "updated");
    handlers.put("cancel", cmd -> "cancelled");
  }

  public String execute(Cmd cmd) {
    // 动态查找 — codegraph 看不到 → create/update/cancel 的引用
    return handlers.get(cmd.getType()).apply(cmd);
  }
}