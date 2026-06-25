#!/usr/bin/env node
/**
 * verify-spec.mjs — Codegraph-friendly coding spec verifier
 *
 * Scans a target directory for violations of the spec in docs/06-anti-patterns.md.
 * Outputs a human-readable or JSON report of all findings.
 *
 * Usage:
 *   node scripts/verify-spec.mjs <target-dir> [options]
 *
 * Options:
 *   --rules=<csv>     Only run specified rules (default: all)
 *   --format=text|json Output format (default: text)
 *   --quiet           Only print summary
 *   --help            Show this help
 *
 * Detected rules (tag = 适用语言):
 *   anonymous-export     `export default { ... }` or `module.exports = { ... }`        [JS/TS]
 *   any-usage            `: any`, `as any`, `@ts-ignore`, `@ts-expect-error`            [JS/TS]
 *   string-callback      `setTimeout('fn', ...)`, `handlers['name']()`                  [JS/TS]
 *   wildcard-re-export   `export * from ...`                                           [JS/TS]
 *   non-null-assertion   `!.` non-null assertion                                       [JS/TS]
 *   string-status-type   `type X = 'a' | 'b'` for status (instead of enum)             [JS/TS]
 *   large-function       Functions > 50 lines                                          [JS/TS]
 *   deep-nesting         > 3 levels of if/for/while nesting                            [brace langs]
 *   utility-bucket       utils.ts / helpers.ts / misc.ts filename                      [all]
 *   service-locator      Global singleton pattern (`Services.foo()`)                    [all]
 *   dynamic-method-call  `obj[methodName](...)`, Python `getattr(o,n)()`               [all]
 *   error-swallow        Empty `catch {}` / Python `except: pass`                      [all]
 *   short-identifier     Abbreviated name w/ consecutive caps (procUR, calcOT)          [JS/TS/Py/Java]
 *
 * 多语言覆盖（v0.10）—— 历史 bug：规则全是 JS/TS regex 却声明 18 语言，扫 Python 返 0 violations 假合规。
 *   ✅ JS/TS   — 全部 13 条规则
 *   ✅ Python  — short-identifier / error-swallow(except:pass) / dynamic(getattr, dict[]) / service-locator
 *   ✅ Java    — short-identifier / error-swallow(catch{}) / service-locator / dynamic(dict[] 由 codegraph 侧体现)
 *   ⚠️ 其他语言（Go/Rust/Swift/Kotlin/Dart/C++/PHP/Ruby）— 仅语言无关规则；语言特有反模式待补（缺 fixture 无法针对性验证）
 *   已知漏报：short-identifier 漏 vldEml 类（无连续大写的辅音缩写）—— 完美检测需常用词白名单，过度工程
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve, basename, extname } from 'node:path';

// =============================================================================
// CLI argument parsing
// =============================================================================

function parseArgs(argv) {
  const args = {
    target: null,
    rules: null,
    format: 'text',
    quiet: false,
    help: false,
  };
  for (const arg of argv.slice(2)) {
    if (arg === '--help' || arg === '-h') {
      args.help = true;
    } else if (arg === '--quiet' || arg === '-q') {
      args.quiet = true;
    } else if (arg.startsWith('--format=')) {
      args.format = arg.slice('--format='.length);
    } else if (arg.startsWith('--rules=')) {
      args.rules = arg.slice('--rules='.length).split(',').map(s => s.trim());
    } else if (!args.target) {
      args.target = arg;
    }
  }
  return args;
}

const HELP = `
verify-spec.mjs — Codegraph-friendly coding spec verifier

Usage:
  node scripts/verify-spec.mjs <target-dir> [options]

Options:
  --rules=<csv>     Only run specified rules (comma-separated)
  --format=text|json Output format (default: text)
  --quiet           Only print summary
  --help, -h        Show this help

Available rules:
  anonymous-export, any-usage, string-callback, service-locator,
  large-function, deep-nesting, utility-bucket, wildcard-re-export,
  dynamic-method-call, non-null-assertion, error-swallow, string-status-type,
  short-identifier, field-injection, generic-exception, giant-class

Examples:
  node scripts/verify-spec.mjs src/
  node scripts/verify-spec.mjs src/ --rules=any-usage,anonymous-export
  node scripts/verify-spec.mjs src/ --format=json > violations.json
`;

// =============================================================================
// File walking
// =============================================================================

const SOURCE_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.py', '.go', '.java', '.rs', '.rb', '.php', '.swift',
  '.kt', '.dart', '.cpp', '.cc', '.cxx', '.hpp', '.h',
]);

// JS/TS 家族扩展名 —— export default / as any / setTimeout 等规则仅对此家族有效
const JS_TS_EXTS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'];

// 大括号语言扩展名 —— large-function/deep-nesting 等依赖 {} 配对的规则仅对这些有效
// （Python/Ruby 用缩进，不适用 brace 类规则）
const BRACE_EXTS = [
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.java', '.go', '.rs', '.php', '.swift', '.kt', '.dart',
  '.cpp', '.cc', '.cxx', '.hpp', '.h',
];

// 每条规则适用的语言（扩展名列表）；未列出的规则 = 全语言。
// 集中管理，避免 JS/TS 专用 regex 误扫 Python/Go 等语言（历史 bug：返回 0 violations 假合规）。
const RULE_LANGS = {
  'anonymous-export':     JS_TS_EXTS,                 // export default / module.exports 是 JS/TS 语法
  'any-usage':            JS_TS_EXTS,                 // as any / @ts-ignore 是 TS 语法
  'string-callback':      JS_TS_EXTS,                 // setTimeout/addEventListener/.on 是 JS 运行时 API
  'wildcard-re-export':   JS_TS_EXTS,                 // export * 是 ESM 语法
  'non-null-assertion':   JS_TS_EXTS,                 // !. 是 TS 语法
  'string-status-type':   JS_TS_EXTS,                 // type X = 'a' | 'b' 是 TS 语法
  'large-function':       [...JS_TS_EXTS, '.java'],   // v0.12: 加 Java 方法签名识别
  'deep-nesting':         BRACE_EXTS,                 // 依赖 {} 配对（Python/Ruby 缩进语言排除）
  'short-identifier':     [...JS_TS_EXTS, '.py', '.java'],  // 跨 ts/js/py/java 函数/方法定义名
  // 全语言（未列出）：utility-bucket（文件名）/ service-locator / error-swallow / dynamic-method-call
};

// 规范化语言 tag，供 check 内按语言分支（如 error-swallow 区分 catch vs except）
function langOf(filePath) {
  const ext = extname(filePath).toLowerCase();
  if (JS_TS_EXTS.includes(ext)) return 'js';
  const map = {
    '.py': 'py', '.java': 'java', '.go': 'go', '.rs': 'rust',
    '.rb': 'ruby', '.php': 'php', '.swift': 'swift', '.kt': 'kotlin',
    '.dart': 'dart',
    '.cpp': 'cpp', '.cc': 'cpp', '.cxx': 'cpp', '.hpp': 'cpp', '.h': 'cpp',
  };
  return map[ext] || ext.replace('.', '') || 'unknown';
}

// 规则是否适用于该文件（按 RULE_LANGS 过滤；未声明 = 全语言）
function ruleApplies(ruleName, filePath) {
  const exts = RULE_LANGS[ruleName];
  if (!exts) return true;
  const lower = filePath.toLowerCase();
  return exts.some(e => lower.endsWith(e));
}

const IGNORE_DIRS = new Set([
  'node_modules', '.git', '.codegraph', 'dist', 'build', 'out',
  '__pycache__', 'target', '.gradle', 'vendor', '.next', '.nuxt',
  'coverage', '.cache', '.idea', '.vscode', 'spec-fixtures',
]);

// 自检豁免：检测器自身的注释/regex 字面量必然自报。外部项目用注释/regex 行过滤
// (isFalsePositiveLine) 即可，不在 IGNORE_FILES 列表里。
const IGNORE_FILES = new Set([
  'verify-spec.mjs',  // 自身 regex 字面量触发 anonymous-export/string-callback 自检
]);

function walkFiles(target) {
  const files = [];
  function walk(dir) {
    let entries;
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      if (IGNORE_DIRS.has(entry)) continue;
      const fullPath = join(dir, entry);
      let stat;
      try {
        stat = statSync(fullPath);
      } catch {
        continue;
      }
      if (stat.isDirectory()) {
        walk(fullPath);
      } else if (stat.isFile()) {
        if (SOURCE_EXTENSIONS.has(extname(entry)) && !IGNORE_FILES.has(entry)) {
          files.push(fullPath);
        }
      }
    }
  }
  walk(target);
  return files;
}

// =============================================================================
// Rules
// =============================================================================

const RULES = {
  'anonymous-export': {
    severity: 'error',
    docs: '06-anti-patterns.md#反模式-a1匿名导出',
    check(filePath, content, lines) {
      const findings = [];
      const patterns = [
        /export\s+default\s+\{[^}]*\}/g,           // export default { ... }
        /export\s+default\s+(?!class|function|interface|enum|type\s+\w+\s*=)/g,  // export default anon
        /module\.exports\s*=\s*\{[^}]*\}/g,         // module.exports = { ... }
      ];
      lines.forEach((line, i) => {
        for (const pattern of patterns) {
          if (pattern.test(line)) {
            findings.push({
              line: i + 1,
              column: 1,
              text: line.trim(),
              rule: 'anonymous-export',
              message: 'Anonymous export 聚合对象不被 codegraph 索引。请用具名 class/function。',
              severity: 'error',
            });
          }
          pattern.lastIndex = 0;
        }
      });
      return findings;
    },
  },

  'any-usage': {
    severity: 'warning',
    docs: '06-anti-patterns.md#反模式-a7as-any--ts-ignore',
    check(filePath, content, lines) {
      const findings = [];
      const patterns = [
        { re: /:\s*any(?:\s|;|,|\)|\||$)/g, msg: '参数/字段类型为 any，codegraph 看不到类型结构' },
        { re: /\bas\s+any\b/g, msg: '`as any` 强制类型擦除' },
        { re: /\bas\s+unknown\s+as\b/g, msg: '不必要的类型断言链' },
        { re: /\/\/\s*@ts-(?:ignore|expect-error|nocheck)/g, msg: '@ts-ignore 绕过类型检查' },
      ];
      lines.forEach((line, i) => {
        for (const { re, msg } of patterns) {
          if (re.test(line)) {
            findings.push({
              line: i + 1,
              column: 1,
              text: line.trim(),
              rule: 'any-usage',
              message: msg,
              severity: 'warning',
            });
          }
          re.lastIndex = 0;
        }
      });
      return findings;
    },
  },

  'string-callback': {
    severity: 'error',
    docs: '06-anti-patterns.md#反模式-a4字符串-callback',
    check(filePath, content, lines) {
      const findings = [];
      const patterns = [
        { re: /\bset(?:Timeout|Interval)\(\s*['"`]/g, msg: 'setTimeout/setInterval 字符串函数名不被 codegraph 索引' },
        { re: /addEventListener\(\s*['"`][^'"`]+['"`]\s*,\s*['"`]/g, msg: 'addEventListener 字符串 handler 不被索引' },
        { re: /\.on\(\s*['"`][^'"`]+['"`]\s*,\s*['"`]/g, msg: 'EventEmitter `.on()` 字符串 handler 不被索引' },
        { re: /\['handler['"]\]|\["handler['"]\]/g, msg: '字符串属性访问 handler 不被追踪' },
      ];
      lines.forEach((line, i) => {
        for (const { re, msg } of patterns) {
          if (re.test(line)) {
            findings.push({
              line: i + 1,
              column: 1,
              text: line.trim(),
              rule: 'string-callback',
              message: msg,
              severity: 'error',
            });
          }
          re.lastIndex = 0;
        }
      });
      return findings;
    },
  },

  'service-locator': {
    severity: 'warning',
    docs: '06-anti-patterns.md#反模式-a5服务定位器service-locator',
    check(filePath, content, lines) {
      const findings = [];
      // 简单的 service locator 检测：全局 services 变量 / Registry.get 调用
      const patterns = [
        { re: /^(?:const|let|var)\s+(?:services|registry|container|di)\s*=\s*\{/i, msg: '全局服务定位器对象 — codegraph 看不到类间依赖' },
        { re: /\b(?:services|registry|container)\.\w+\.\w+\(/g, msg: '通过服务定位器链式调用 — 调用追踪被切断' },
      ];
      lines.forEach((line, i) => {
        for (const { re, msg } of patterns) {
          if (re.test(line)) {
            findings.push({
              line: i + 1,
              column: 1,
              text: line.trim(),
              rule: 'service-locator',
              message: msg,
              severity: 'warning',
            });
          }
          re.lastIndex = 0;
        }
      });
      return findings;
    },
  },

  'large-function': {
    severity: 'warning',
    docs: '../docs/03-function-shape.md#规则-31函数体--50-行含注释',
    check(filePath, content, lines) {
      const findings = [];
      // 简化版：检测大括号配对，统计每个函数体行数
      // 注意：这是粗略估计，可能误报多行字符串/template literal
      let depth = 0;
      let funcStart = -1;
      let funcName = '';
      const functionRegex = /^\s*(?:export\s+)?(?:async\s+)?function\s+(\w+)|^\s*(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?\([^)]*\)\s*=>/;
      // v0.12: Java 方法签名识别（修饰符 + 返回类型 + 方法名）
      const javaMethodRegex = /^\s*(?:@\w+(?:\([^)]*\))?\s+)*(?:public|private|protected)\s+(?:static\s+)?[\w<>,\[\]\s]+\s+(\w+)\s*\(/;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const isJava = langOf(filePath) === 'java';
        const match = line.match(isJava ? javaMethodRegex : functionRegex);
        if (match && depth === 0) {
          funcName = match[1] || match[2];
          funcStart = i;
          depth = isJava ? countBraces(line) : (countBraces(line) - countBraces(line, '{', '}'));
          if (depth <= 0) {
            // 单行函数，不检测
            funcStart = -1;
            depth = 0;
          }
          continue;
        }
        if (funcStart >= 0) {
          depth += countBraces(line);
          if (depth <= 0) {
            const length = i - funcStart + 1;
            if (length > 50) {
              findings.push({
                line: funcStart + 1,
                column: 1,
                text: `${funcName}: ${length} lines`,
                rule: 'large-function',
                message: `函数 ${funcName} 有 ${length} 行，超过 50 行限制（建议拆分）`,
                severity: 'warning',
              });
            }
            funcStart = -1;
            depth = 0;
            funcName = '';
          }
        }
      }
      return findings;
    },
  },

  'deep-nesting': {
    severity: 'warning',
    docs: '../docs/03-function-shape.md#规则-32避免过深嵌套',
    check(filePath, content, lines) {
      const findings = [];
      let maxNesting = 0;
      let maxNestingLine = 0;
      let nesting = 0;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // 简化：检测 if/for/while/try 起始
        const opens = (line.match(/\b(?:if|for|while|try)\s*\(/g) || []).length;
        const closes = (line.match(/\)\s*\{/g) || []).length;
        nesting += opens - closes;
        if (nesting > maxNesting) {
          maxNesting = nesting;
          maxNestingLine = i + 1;
        }
        // 大括号归零
        if (line.includes('}')) nesting = Math.max(0, nesting - 1);
      }

      if (maxNesting > 3) {
        findings.push({
          line: maxNestingLine,
          column: 1,
          text: `nesting depth: ${maxNesting}`,
          rule: 'deep-nesting',
          message: `检测到 ${maxNesting} 层嵌套（限制 3 层），建议用 early return 重构`,
          severity: 'warning',
        });
      }
      return findings;
    },
  },

  'utility-bucket': {
    severity: 'warning',
    docs: '06-anti-patterns.md#反模式-a9utils-桶',
    check(filePath, content, lines) {
      const findings = [];
      const name = basename(filePath).toLowerCase();
      // 原 JS/TS 黑名单（不变）
      const badNames = ['utils.ts', 'helpers.ts', 'misc.ts', 'common.ts', 'shared.ts', 'stuff.ts', 'util.ts'];
      if (badNames.includes(name) || badNames.some(b => name.endsWith('/' + b))) {
        findings.push({
          line: 1,
          column: 1,
          text: name,
          rule: 'utility-bucket',
          message: `文件 ${name} 是"通用桶"，应按业务域拆分（orders/, users/, auth/）`,
          severity: 'warning',
        });
        return findings;
      }
      // v0.12: Java 后缀检测（endsWith 避免贪婪前缀 bug）
      if (langOf(filePath) === 'java') {
        if (name.endsWith('utils.java') || name.endsWith('util.java') || name.endsWith('helper.java')) {
          findings.push({
            line: 1,
            column: 1,
            text: name,
            rule: 'utility-bucket',
            message: `文件 ${name} 是 *Utils/*Util/*Helper 反模式命名 — 按业务域拆分（accounts/ audit/ reconciliation/）`,
            severity: 'warning',
          });
        }
      }
      return findings;
    },
  },

  'field-injection': {
    severity: 'warning',
    docs: 'per-language/java.md#java12禁止字段注入',
    check(filePath, content, lines) {
      if (langOf(filePath) !== 'java') return [];
      const findings = [];
      lines.forEach((line, i) => {
        // v0.12: @Autowired / @Resource 字段注入检测（排除 private final = 构造器注入的合规形式）
        const isAnn = /^\s*@(Autowired|Resource|Inject)\s*$/.test(line);
        const isAnnInline = /^\s*@(Autowired|Resource|Inject)\s+(private|protected)\s+(?!final\s)/.test(line);
        if (isAnn || isAnnInline) {
          const next = lines[i + 1] || '';
          const fieldIsNonFinal = /^\s*(?:private|protected)\s+(?!final\s)/.test(next);
          const sameLineField = /(?:private|protected)\s+(?!final\s)/.test(line);
          if (fieldIsNonFinal || sameLineField) {
            findings.push({
              line: i + 1,
              column: 1,
              text: line.trim(),
              rule: 'field-injection',
              message: '字段注入违反 JAVA.4 — 改用构造器注入 + `private final` 才能建 type_of 边',
              severity: 'warning',
            });
          }
        }
      });
      return findings;
    },
  },

  'generic-exception': {
    severity: 'warning',
    docs: 'per-language/java.md#java14禁止-throw-new-runtimeexception',
    check(filePath, content, lines) {
      if (langOf(filePath) !== 'java') return [];
      const findings = [];
      lines.forEach((line, i) => {
        // v0.12: throw new RuntimeException / Exception 检测
        if (/\bthrow\s+new\s+(RuntimeException|Exception)\s*\(/.test(line)) {
          findings.push({
            line: i + 1,
            column: 1,
            text: line.trim(),
            rule: 'generic-exception',
            message: '通用异常 — 改用业务异常类（codegraph 看不到具体节点）',
            severity: 'warning',
          });
        }
      });
      return findings;
    },
  },

  'giant-class': {
    severity: 'warning',
    docs: 'per-language/java.md#java16类体--500-行巨型类',
    check(filePath, content, lines) {
      if (langOf(filePath) !== 'java') return [];
      const findings = [];
      // v0.12: Java 类体 > 500 行检测（brace 配对启发式）
      const classRegex = /^\s*(?:@\w+(?:\([^)]*\))?\s+)*(?:public\s+)?(?:abstract\s+)?(?:final\s+)?class\s+(\w+)/;
      let classStart = -1;
      let className = '';
      let depth = 0;
      for (let i = 0; i < lines.length; i++) {
        const m = lines[i].match(classRegex);
        if (m && classStart < 0) {
          className = m[1];
          classStart = i;
          depth = (lines[i].match(/\{/g) || []).length - (lines[i].match(/\}/g) || []).length;
          if (depth <= 0) {
            classStart = -1;
            depth = 0;
          }
          continue;
        }
        if (classStart >= 0) {
          depth += (lines[i].match(/\{/g) || []).length;
          depth -= (lines[i].match(/\}/g) || []).length;
          if (depth <= 0) {
            const len = i - classStart + 1;
            if (len > 500) {
              findings.push({
                line: classStart + 1,
                column: 1,
                text: `${className}: ${len} lines`,
                rule: 'giant-class',
                message: `类 ${className} ${len} 行 > 500 行限制 — 按职责拆分多个 Service`,
                severity: 'warning',
              });
            }
            classStart = -1;
          }
        }
      }
      return findings;
    },
  },

  'wildcard-re-export': {
    severity: 'warning',
    docs: '../docs/02-module-organization.md#规则-23避免重新导出聚合桶',
    check(filePath, content, lines) {
      const findings = [];
      lines.forEach((line, i) => {
        if (/\bexport\s*\*\s*from\b/.test(line)) {
          findings.push({
            line: i + 1,
            column: 1,
            text: line.trim(),
            rule: 'wildcard-re-export',
            message: '`export * from` 让 codegraph 无法静态确定重新导出的符号',
            severity: 'warning',
          });
        }
      });
      return findings;
    },
  },

  'dynamic-method-call': {
    severity: 'error',
    docs: '../docs/05-call-paths.md#规则-53避免动态方法调用',
    check(filePath, content, lines) {
      const findings = [];
      const lang = langOf(filePath);
      lines.forEach((line, i) => {
        // 通用: obj[xxx]() / obj["xxx"]() 计算属性访问 + 调用
        if (/\]\s*\(/.test(line) || /\[\s*['"`]\w+['"`]\s*\]\s*\(/.test(line)) {
          findings.push({
            line: i + 1,
            column: 1,
            text: line.trim(),
            rule: 'dynamic-method-call',
            message: '计算属性访问 + 调用 — 完全不可见',
            severity: 'error',
          });
          return;
        }
        // Python: getattr(obj, name)() 动态分发（PY.7 / CLAUDE.md 必避）
        if (lang === 'py' && /\bgetattr\s*\([^)]*\)\s*\(/.test(line)) {
          findings.push({
            line: i + 1,
            column: 1,
            text: line.trim(),
            rule: 'dynamic-method-call',
            message: 'getattr(obj, name)() 动态分发 — codegraph 看不到目标方法',
            severity: 'error',
          });
        }
      });
      return findings;
    },
  },

  'non-null-assertion': {
    severity: 'info',
    docs: '../docs/05-call-paths.md#规则-58错误传播显式',
    check(filePath, content, lines) {
      const findings = [];
      lines.forEach((line, i) => {
        // `!.` 不是 `!==`/`!=`
        const matches = line.matchAll(/\w!\./g);
        for (const m of matches) {
          // 排除 `!==` 和 `!=` 的情况
          const before = line[m.index - 1];
          if (before !== '=' && before !== '!') {
            findings.push({
              line: i + 1,
              column: (m.index || 0) + 1,
              text: line.trim(),
              rule: 'non-null-assertion',
              message: '`!` 非空断言隐藏类型问题，请用显式 null 检查',
              severity: 'info',
            });
          }
        }
      });
      return findings;
    },
  },

  'error-swallow': {
    severity: 'warning',
    docs: '06-anti-patterns.md#反模式-a14错误吞掉',
    check(filePath, content, lines) {
      const findings = [];
      const lang = langOf(filePath);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // JS/TS/Java/C#: catch (...) {} 空体
        if (/\bcatch\s*\([^)]*\)\s*\{\s*\}/.test(line)) {
          findings.push({
            line: i + 1,
            column: 1,
            text: line.trim(),
            rule: 'error-swallow',
            message: '空 catch 块吞掉异常 — 错误传播被切断',
            severity: 'warning',
          });
          continue;
        }
        // v0.12: 单行 catch + log.* 吞错模式
        if (/\bcatch\s*\([^)]*\)\s*\{\s*log\.(debug|info|warn|error)\s*\([^;]*\)\s*;?\s*\}/.test(line)) {
          findings.push({
            line: i + 1,
            column: 1,
            text: line.trim(),
            rule: 'error-swallow',
            message: '单行 catch+log.* 吞掉异常 — 错误传播被切断',
            severity: 'warning',
          });
          continue;
        }
        // v0.12: 多行 catch（catch 在一行，log.* 在下一行）
        if (/\bcatch\s*\([^)]*\)\s*\{\s*$/.test(line)) {
          const next = lines[i + 1] || '';
          if (/^\s*log\.(debug|info|warn|error)\s*\(/.test(next)) {
            findings.push({
              line: i + 1,
              column: 1,
              text: line.trim() + ' / ' + next.trim(),
              rule: 'error-swallow',
              message: '多行 catch+log.* 吞掉异常 — 错误传播被切断',
              severity: 'warning',
            });
            continue;
          }
        }
        if (lang === 'py') {
          // Python: except ...: pass / ...  （单行）
          if (/^\s*except\b.*:\s*(?:pass|\.\.\.)\s*$/.test(line)) {
            findings.push({
              line: i + 1,
              column: 1,
              text: line.trim(),
              rule: 'error-swallow',
              message: '空 except 体（pass/...）吞掉异常 — 错误传播被切断',
              severity: 'warning',
            });
            continue;
          }
          // Python: except ...: 换行后首行是 pass/...
          if (/^\s*except\b.*:\s*$/.test(line) && i + 1 < lines.length && /^\s*(?:pass|\.\.\.)\s*$/.test(lines[i + 1])) {
            findings.push({
              line: i + 1,
              column: 1,
              text: line.trim(),
              rule: 'error-swallow',
              message: '空 except 体（pass/...）吞掉异常 — 错误传播被切断',
              severity: 'warning',
            });
          }
        }
      }
      return findings;
    },
  },

  'string-status-type': {
    severity: 'info',
    docs: '../docs/04-type-system.md#规则-46枚举-vs-联合类型',
    check(filePath, content, lines) {
      const findings = [];
      // 检测 type Status = 'a' | 'b' 这种状态联合
      lines.forEach((line, i) => {
        const match = line.match(/^\s*(?:export\s+)?type\s+(\w*Status\w*|\w*State\w*)\s*=\s*['"`]/);
        if (match) {
          findings.push({
            line: i + 1,
            column: 1,
            text: line.trim(),
            rule: 'string-status-type',
            message: `状态类型 ${match[1]} 用字符串联合 — 建议改用 enum 提升可搜索性`,
            severity: 'info',
          });
        }
      });
      return findings;
    },
  },

  'short-identifier': {
    severity: 'info',
    docs: '../docs/01-naming-conventions.md#规则-n3搜索友好标识符',
    check(filePath, content, lines) {
      const findings = [];
      const lang = langOf(filePath);
      // 各语言函数/方法定义名提取
      const defPatterns = {
        js: [
          /\bfunction\s+([A-Za-z_$][\w$]*)/g,                                          // function foo()
          /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>/g, // const foo = () =>
        ],
        py: [
          /\bdef\s+([A-Za-z_]\w*)/g,                                                    // def foo()
        ],
        java: [
          /\b(?:public|private|protected)\s+(?:[\w<>\[\],?\s]+?)\s+([A-Za-z_]\w*)\s*\(/g, // 修饰符 返回类型 name(
        ],
      };
      const patterns = defPatterns[lang] || [];
      const reported = new Set();
      lines.forEach((line, i) => {
        for (const re of patterns) {
          re.lastIndex = 0;
          let m;
          while ((m = re.exec(line)) !== null) {
            const name = m[1];
            if (!name) continue;
            // 启发式：长度 ≤ 8 且含连续 ≥2 大写字母（覆盖 procUR/calcOT/URL/ID 类缩写）
            // 已知漏报：vldEml 类无连续大写的辅音缩写 —— 完美检测需常用词白名单，过度工程
            if (name.length <= 8 && /[A-Z]{2,}/.test(name) && !reported.has(name)) {
              reported.add(name);
              findings.push({
                line: i + 1,
                column: (m.index || 0) + 1,
                text: name,
                rule: 'short-identifier',
                message: `标识符 \`${name}\` 疑似缩写（含连续大写字母）—— codegraph name 字段无可读性，自然语言搜索难命中。建议完整命名（processUserRegistration 而非 procUR）。`,
                severity: 'info',
              });
            }
          }
        }
      });
      return findings;
    },
  },
};

function countBraces(line, openChar = '{', closeChar = '}') {
  let count = 0;
  let inString = false;
  let stringChar = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inString) {
      if (c === stringChar && line[i - 1] !== '\\') inString = false;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      inString = true;
      stringChar = c;
      continue;
    }
    if (c === openChar) count++;
    else if (c === closeChar) count--;
  }
  return count;
}

// =============================================================================
// Runner
// =============================================================================

function isFalsePositiveLine(line, lang) {
  const trimmed = line.trim();
  // 注释行（多行块注释 `*` 起始 / 单行 `//` 起始 / 块注释开头 `/*` / Python·Ruby 行注释 `#`）
  // 注：Rust `#` 是属性宏（#[derive]），不在此过滤
  if (trimmed.startsWith('*') || trimmed.startsWith('//') || trimmed.startsWith('/*')) return true;
  if ((lang === 'py' || lang === 'ruby') && trimmed.startsWith('#')) return true;
  // 字符串字面量行（行内只有引号包裹的内容）
  if (/^\s*['"`].*['"`]\s*[;,)\]]?\s*$/.test(line)) return true;
  // regex literal 行（任意位置出现 `/.../flags` 模式）：
  //   const NAME = /.../flags;
  //   return /.../flags;
  //   if (x && /.../flags.test(x))
  //   const re = packageSection.match(/name\s*=\s*["']([^"'\n]+)["']/);
  //   [/]\s*\( 会误报字符类结尾 `]` + 函数调用 `(` 的 dynamic-method-call
  // 整行含 regex literal 即跳过（真实 dynamic-method-call 不会带 regex literal）
  if (/\/[^/\n]+\/[gimsuy]*/.test(line)) return true;
  // new RegExp(template literal) 行：template 里的字符类 `['"]` 会被误判
  if (/\bnew\s+RegExp\s*\(/.test(line)) return true;
  return false;
}

function runRules(filePath, content, enabledRules) {
  const lang = langOf(filePath);
  const rawLines = content.split('\n');
  // 过滤 false positive 行（注释/字符串/regex literal），但保留原行号 → 行号在 check 报错时仍可用
  const lines = rawLines.map((line, i) => isFalsePositiveLine(line, lang) ? '' : line);
  const findings = [];
  for (const [ruleName, rule] of Object.entries(RULES)) {
    if (enabledRules && !enabledRules.includes(ruleName)) continue;
    if (!ruleApplies(ruleName, filePath)) continue;
    try {
      findings.push(...rule.check(filePath, content, lines));
    } catch (err) {
      // 单条规则失败不应阻塞整体扫描
      if (process.env.DEBUG) {
        console.error(`[verify-spec] Rule ${ruleName} failed on ${filePath}: ${err.message}`);
      }
    }
  }
  return findings;
}

function formatText(results, target) {
  const lines = [];
  const { summary, findings } = results;
  const root = resolve(target);

  lines.push('');
  lines.push('━'.repeat(72));
  lines.push('  Codegraph-Friendly Spec Verification Report');
  lines.push('━'.repeat(72));
  lines.push(`  Target: ${root}`);
  lines.push(`  Files scanned: ${summary.filesScanned}`);
  lines.push(`  Total violations: ${summary.totalFindings}`);
  lines.push('');

  // 按 rule 分组
  const byRule = {};
  for (const f of findings) {
    if (!byRule[f.rule]) byRule[f.rule] = [];
    byRule[f.rule].push(f);
  }

  const severityOrder = { error: 0, warning: 1, info: 2 };
  const sortedRules = Object.entries(byRule).sort((a, b) => {
    const aMin = Math.min(...a[1].map(f => severityOrder[f.severity] ?? 3));
    const bMin = Math.min(...b[1].map(f => severityOrder[f.severity] ?? 3));
    return aMin - bMin;
  });

  for (const [ruleName, ruleFindings] of sortedRules) {
    const rule = RULES[ruleName];
    const severityIcon = {
      error: '✗ ERROR  ',
      warning: '⚠ WARNING',
      info: 'ℹ INFO   ',
    };
    lines.push('');
    lines.push(`[${severityIcon[ruleFindings[0].severity]}] ${ruleName}  (${ruleFindings.length} violation${ruleFindings.length === 1 ? '' : 's'})`);
    lines.push(`  → See: ${rule.docs}`);
    lines.push('');
    for (const f of ruleFindings.slice(0, 10)) { // 每个规则最多显示 10 条
      const relPath = relative(root, f.filePath);
      lines.push(`  ${relPath}:${f.line}:${f.column}`);
      lines.push(`    ${f.text}`);
      lines.push(`    → ${f.message}`);
    }
    if (ruleFindings.length > 10) {
      lines.push(`  ... and ${ruleFindings.length - 10} more`);
    }
  }

  if (findings.length === 0) {
    lines.push('');
    lines.push('✓ No violations found! All files comply with the codegraph-friendly spec.');
    lines.push('');
  } else {
    lines.push('');
    lines.push('━'.repeat(72));
    lines.push('  Summary');
    lines.push('━'.repeat(72));
    const errorCount = findings.filter(f => f.severity === 'error').length;
    const warnCount = findings.filter(f => f.severity === 'warning').length;
    const infoCount = findings.filter(f => f.severity === 'info').length;
    lines.push(`  Errors:   ${errorCount}`);
    lines.push(`  Warnings: ${warnCount}`);
    lines.push(`  Info:     ${infoCount}`);
    if (errorCount > 0) {
      lines.push('');
      lines.push('  ✗ Spec violations found. Please fix before committing.');
      process.exitCode = 1;
    } else {
      lines.push('');
      lines.push('  ✓ No errors. Warnings/info can be addressed gradually.');
    }
    lines.push('');
  }

  return lines.join('\n');
}

function formatJson(results) {
  return JSON.stringify(results, null, 2);
}

// =============================================================================
// Main
// =============================================================================

function main() {
  const args = parseArgs(process.argv);

  if (args.help) {
    console.log(HELP);
    return;
  }

  if (!args.target) {
    console.error('Error: target directory required');
    console.log(HELP);
    process.exit(2);
  }

  const target = resolve(args.target);
  if (!existsSync(target)) {
    console.error(`Error: target directory does not exist: ${target}`);
    process.exit(2);
  }

  const enabledRules = args.rules;
  if (enabledRules) {
    const unknown = enabledRules.filter(r => !(r in RULES));
    if (unknown.length > 0) {
      console.error(`Error: unknown rule(s): ${unknown.join(', ')}`);
      console.log('Available rules: ' + Object.keys(RULES).join(', '));
      process.exit(2);
    }
  }

  const files = walkFiles(target);
  const allFindings = [];

  for (const file of files) {
    let content;
    try {
      content = readFileSync(file, 'utf-8');
    } catch {
      continue;
    }
    const findings = runRules(file, content, enabledRules);
    for (const f of findings) {
      f.filePath = file;
      allFindings.push(f);
    }
  }

  const results = {
    summary: {
      target,
      filesScanned: files.length,
      totalFindings: allFindings.length,
      timestamp: new Date().toISOString(),
      enabledRules: enabledRules || Object.keys(RULES),
    },
    findings: allFindings,
  };

  if (args.format === 'json') {
    console.log(formatJson(results));
  } else if (!args.quiet) {
    console.log(formatText(results, target));
  } else {
    console.log(`${results.summary.totalFindings} violations across ${results.summary.filesScanned} files`);
  }
}

main();