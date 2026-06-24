// 正例：Java 直接方法引用 / lambda —— codegraph 能建立 setup → cleanup 的边

import java.util.Timer;
import java.util.TimerTask;

public class Good {
  public static void setup() {
    new Timer().schedule(new TimerTask() {
      @Override
      public void run() {
        cleanup(); // 直接调用，codegraph 看得见
      }
    }, 5000);
  }

  public static void cleanup() {}
}