// 反例：Java Map of Supplier + get().get() —— codegraph 看不到派发链

import java.util.HashMap;
import java.util.Map;
import java.util.function.Supplier;

public class Bad {
  private final Map<String, Supplier<String>> commands = new HashMap<>();
  {
    commands.put("create", () -> "created");
    commands.put("update", () -> "updated");
    commands.put("cancel", () -> "cancelled");
  }

  public String execute(String type) {
    // supplier.get() 是 lambda — codegraph 看不到其内部逻辑
    return commands.get(type).get();
  }
}