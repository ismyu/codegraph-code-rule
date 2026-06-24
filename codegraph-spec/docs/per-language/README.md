# Per-Language Notes（语言特定规则）

> 每种语言的特殊规则——这些是 `01` ~ `05` 通用规范在特定语言上的**额外约束**和**澄清**。

## 已覆盖

| 语言 | 文档 | 重点 |
|---|---|---|
| TypeScript / JavaScript | [typescript.md](typescript.md) | class 字段 vs 方法、`strict`、`as any`、JSX |
| Python | [python.md](python.md) | 类型注解、Django/Flask/FastAPI、`Protocol` |
| Go | [go.md](go.md) | 大小写导出、接口分离、错误处理 |
| Java | [java.md](java.md) | Spring、`implements`、JavaDoc |
| Rust | [rust.md](rust.md) | trait、Result、unsafe |
| C / C++ | [cpp.md](cpp.md) | 头/实现分离、命名空间、宏 |
| C# | [csharp.md](csharp.md) | file-scoped namespace、primary constructor、nullable ref types、ASP.NET Core |
| Ruby | [ruby.md](ruby.md) | RBS/Sorbet、Rails、ActiveRecord、Sidekiq |
| PHP | [php.md](php.md) | strict_types、Laravel、enum、match |
| Swift | [swift.md](swift.md) | struct/class、SwiftUI、async/await、enum associated values |
| Kotlin | [kotlin.md](kotlin.md) | data class、sealed、coroutines、Compose、Spring |
| Dart / Flutter | [dart.md](dart.md) | final、sealed class、Provider、records |

## 待补充（按需求扩展）

| 语言 | 优先级 | 备注 |
|---|---|---|
| Lua / Luau | 低 | Roblox、游戏 |
| Scala | 低 | Akka、Play |
| Objective-C | 低 | iOS legacy |
| Pascal / Delphi | 低 | 遗留系统 |
| R | 低 | 统计脚本 |
| Zig | 低 | 系统级 |
| Elixir | 低 | Phoenix、OTP |
| Erlang | 低 | 电信 |
| Haskell | 低 | 学术/金融 |
| Clojure | 低 | JVM 动态 |

## 写作模板（待新增语言时使用）

每篇 per-language 文档应包含：

1. **语言适用范围**：版本、主流框架
2. **规则编号**：`<LANG>.N`
3. **每条规则**包含：
   - **AI 检查点**：可机器读取的清单
   - **为什么**：技术原理
   - **正例 / 反例**：具体代码
   - **验证方法**：codegraph 命令
4. **常见问题 FAQ**
5. **与其他语言的对比表**
6. **验证命令**

## 与通用规范的关系

通用规范（`01` ~ `06`）适用于所有语言；per-language 文档**只补充**特定语言的内容：

- 通用：命名、模块组织、函数形态、类型系统、调用路径
- 特定：语法细节、惯用约定、框架特定反模式

不要在 per-language 中重复通用规则，只补充增量内容。