// 反例：Java 字符串 callback —— codegraph 看到字符串但看不到目标方法
// java.util.Timer.schedule 的字符串参数 — codegraph 不索引字符串到方法的映射

import java.util.Timer;
import java.util.TimerTask;

public class Bad {
  public static void setup() {
    // "cleanup" 字符串 — codegraph 看不到 → cleanup 的引用
    new Timer().schedule(new TimerTask() {
      @Override
      public void run() {
        invoke("cleanup");
      }
    }, 5000);
  }

  private static void invoke(String methodName) {
    // 反射调用，codegraph 完全无法追踪
    try {
      Bad.class.getMethod(methodName).invoke(null);
    } catch (Exception e) {
      // swallowed
    }
  }

  public static void cleanup() {}
}