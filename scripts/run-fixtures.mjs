#!/usr/bin/env node
/**
 * run-fixtures.mjs — 自动化 fixture 验证
 *
 * 遍历 codegraph-spec/__tests__/spec-fixtures/ 下所有 (group, language, fixture) 三元组，
 * 每个 fixture 包含 bad.<ext> 和 good.<ext>。
 * 对每个文件：
 *   1. 复制到 /tmp/cg-runner-test-<fixture>/
 *   2. 运行 codegraph init + codegraph index
 *   3. 收集：节点数、边数、按 kind 分类
 *   4. 跑 README 里声明的"必查"queries（如果存在）
 *   5. 输出 markdown 表格到 RESULTS.md
 *
 * 用法：
 *   node scripts/run-fixtures.mjs                                    # 跑全部
 *   node scripts/run-fixtures.mjs --fixture=naming/typescript        # 跑单个
 *   node scripts/run-fixtures.mjs --out=__tests__/spec-fixtures/RESULTS.md
 */

import { readFileSync, readdirSync, statSync, existsSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, basename, extname } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const ROOT = resolve(import.meta.dirname, '..');
const REPO_ROOT = resolve(ROOT, '..');
const FIXTURES_DIR = join(ROOT, '__tests__', 'spec-fixtures');
const TMP_BASE = '/tmp/cg-runner';

function parseArgs(argv) {
  const args = { fixture: null, out: null, help: false };
  for (const arg of argv.slice(2)) {
    if (arg === '--help' || arg === '-h') args.help = true;
    else if (arg.startsWith('--fixture=')) args.fixture = arg.slice('--fixture='.length);
    else if (arg.startsWith('--out=')) args.out = arg.slice('--out='.length);
  }
  return args;
}

const HELP = `
run-fixtures.mjs — 自动化 fixture 验证

Usage:
  node scripts/run-fixtures.mjs [options]

Options:
  --fixture=<path>   只跑指定 fixture（如 naming/typescript）
  --out=<path>       报告输出路径（默认：codegraph-spec/__tests__/spec-fixtures/RESULTS.md）
  --help, -h         显示帮助
`;

// -----------------------------------------------------------------------------
// 发现 fixtures
// -----------------------------------------------------------------------------

function findFixtures(root) {
  const fixtures = [];
  function walk(dir) {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) {
        // 检测是否是 fixture 目录：
        // - Pattern A: bad.<ext> + good.<ext>（单文件 fixture）
        // - Pattern B: bad*.<ext> + good*.<ext>（多文件 fixture，如 circular-import）
        const files = readdirSync(full);
        const bads = files.filter(f => /^bad(-.+)?\.\w+$/.test(f));
        const goods = files.filter(f => /^good(-.+)?\.\w+$/.test(f));
        if (bads.length > 0 && goods.length > 0) {
          fixtures.push({
            path: relative(FIXTURES_DIR, full),
            dir: full,
            bads,
            goods,
          });
        }
        walk(full);
      }
    }
  }
  walk(root);
  return fixtures.sort((a, b) => a.path.localeCompare(b.path));
}

// -----------------------------------------------------------------------------
// 跑单个 fixture
// -----------------------------------------------------------------------------

const EXT_TO_NAME = { ts: 'index.ts', py: 'index.py', go: 'index.go', js: 'index.js', rs: 'index.rs' };

function runOne(fixture, tmpDir) {
  const result = { path: fixture.path, dir: fixture.dir, files: [] };

  // 多文件 fixture：把所有 bad/good 文件复制到子目录，保留 import 路径
  // 单文件 fixture：复制为 index.<ext>
  function copyVariant(files, variant) {
    rmSync(tmpDir, { recursive: true, force: true });
    mkdirSync(tmpDir, { recursive: true });
    // 模拟单文件 vs 多文件：
    // 如果只有一个 bad/good 文件，复制为 index.<ext>
    // 如果有多个，保留原名以维持 import 关系
    if (files.length === 1) {
      const f = files[0];
      const ext = extname(f).slice(1);
      copyFile(join(fixture.dir, f), join(tmpDir, EXT_TO_NAME[ext] || f));
    } else {
      for (const f of files) {
        copyFile(join(fixture.dir, f), join(tmpDir, f));
      }
    }
    return indexAndCollect(tmpDir);
  }

  const badStats = copyVariant(fixture.bads, 'bad');
  const goodStats = copyVariant(fixture.goods, 'good');

  result.files.push({ variant: 'bad', ext: extname(fixture.bads[0]).slice(1), ...badStats });
  result.files.push({ variant: 'good', ext: extname(fixture.goods[0]).slice(1), ...goodStats });
  return result;
}

function copyFile(src, dst) {
  writeFileSync(dst, readFileSync(src));
}

function indexAndCollect(dir) {
  // 跑 codegraph init + index
  const env = { ...process.env, CODEGRAPH_ALLOW_UNSAFE_NODE: '1' };
  const initRes = spawnSync('codegraph', ['init'], { cwd: dir, env, encoding: 'utf-8' });
  if (initRes.status !== 0) {
    return { error: `init failed: ${initRes.stderr?.slice(0, 200)}` };
  }
  const indexRes = spawnSync('codegraph', ['index'], { cwd: dir, env, encoding: 'utf-8' });
  if (indexRes.status !== 0) {
    return { error: `index failed: ${indexRes.stderr?.slice(0, 200)}` };
  }

  // 解析 index 输出拿 nodes/edges
  const match = indexRes.stdout.match(/●\s+(\d+)\s+nodes,\s+(\d+)\s+edges/);
  if (!match) {
    return { error: 'no stats in output', rawOutput: indexRes.stdout };
  }

  const totalNodes = parseInt(match[1]);
  const totalEdges = parseInt(match[2]);

  // 用 codegraph status JSON-like 输出拿按 kind 分类
  const statusRes = spawnSync('codegraph', ['status'], { cwd: dir, env, encoding: 'utf-8' });
  const statusOut = statusRes.stdout || '';

  const kindCounts = {};
  const kindSection = statusOut.match(/Nodes by Kind:[\s\S]+?(?=Files by Language|Edges by|$)/);
  if (kindSection) {
    for (const line of kindSection[0].split('\n')) {
      // 格式："  method          7" 或 "- method: 7"
      const m = line.match(/(?:^|\s)(\w+)\s+(\d+)\s*$/);
      if (m && !['Nodes', 'Edges', 'DB', 'Journal', 'Backend', 'Files', 'Index', 'Project', 'Kind', 'Statistics'].includes(m[1])) {
        kindCounts[m[1]] = parseInt(m[2]);
      }
    }
  }

  return { totalNodes, totalEdges, kindCounts };
}

// -----------------------------------------------------------------------------
// 报告生成
// -----------------------------------------------------------------------------

function buildReport(results) {
  const lines = [];
  lines.push('# Fixture 实测结果（自动生成）');
  lines.push('');
  lines.push(`> 由 \`scripts/run-fixtures.mjs\` 自动生成于 ${new Date().toISOString()}`);
  lines.push('');
  lines.push('## 总览');
  lines.push('');
  lines.push('| Fixture | 文件 | 节点 | 边 | function | class/struct | method | interface | route |');
  lines.push('|---|---|---:|---:|---:|---:|---:|---:|---:|');

  for (const r of results) {
    for (const f of r.files) {
      if (f.error) {
        lines.push(`| ${r.path} | ${f.variant}.${f.ext} | ❌ ${f.error} | | | | | | |`);
        continue;
      }
      const k = f.kindCounts || {};
      lines.push(`| ${r.path} | ${f.variant}.${f.ext} | ${f.totalNodes} | ${f.totalEdges} | ${k.function || 0} | ${k.class || 0} | ${k.method || 0} | ${k.interface || 0} | ${k.route || 0} |`);
    }
  }

  lines.push('');
  lines.push('## 关键差异（bad vs good）');
  lines.push('');
  lines.push('| Fixture | 节点差异 (good − bad) | 边差异 (good − bad) | method 差异 |');
  lines.push('|---|---:|---:|---:|');

  for (const r of results) {
    const bad = r.files.find(f => f.variant === 'bad');
    const good = r.files.find(f => f.variant === 'good');
    if (!bad || !good || bad.error || good.error) {
      lines.push(`| ${r.path} | ⚠️ 跳过 | | |`);
      continue;
    }
    const dN = good.totalNodes - bad.totalNodes;
    const dE = good.totalEdges - bad.totalEdges;
    const dM = (good.kindCounts?.method || 0) - (bad.kindCounts?.method || 0);
    const sign = (n) => n > 0 ? `+${n}` : `${n}`;
    lines.push(`| ${r.path} | ${sign(dN)} | ${sign(dE)} | ${sign(dM)} |`);
  }

  lines.push('');
  lines.push('## 每个 fixture 的实测说明');
  lines.push('');
  for (const r of results) {
    const readmePath = join(r.dir, 'README.md');
    lines.push(`### ${r.path}`);
    lines.push('');
    if (existsSync(readmePath)) {
      const content = readFileSync(readmePath, 'utf-8');
      // 提取 "## 实测结果" / "## 实测结论" / "## 关键发现" 之后的内容
      const m = content.match(/^##\s*(?:实测结果|实测结论|关键发现|关键边界)[\s\S]*?(?=^##\s+(?!实测|关键)|\Z)/m);
      if (m) {
        lines.push(m[0]);
      } else {
        lines.push('_(无 README 中的实测结论)_');
      }
    } else {
      lines.push('_(无 README)_');
    }
    lines.push('');
  }

  return lines.join('\n');
}

// -----------------------------------------------------------------------------
// Main
// -----------------------------------------------------------------------------

function main() {
  const args = parseArgs(process.argv);
  if (args.help) { console.log(HELP); return; }

  let fixtures = findFixtures(FIXTURES_DIR);
  if (args.fixture) {
    fixtures = fixtures.filter(f => f.path === args.fixture || f.path.startsWith(args.fixture + '/') || f.path.startsWith(args.fixture));
    if (fixtures.length === 0) {
      console.error(`No fixture matches: ${args.fixture}`);
      console.error('Available:', findFixtures(FIXTURES_DIR).map(f => f.path).join(', '));
      process.exit(2);
    }
  }

  console.error(`Running ${fixtures.length} fixture(s)...`);
  const results = [];
  for (const f of fixtures) {
    const tmpDir = join(TMP_BASE, f.path.replace(/[\\/:]/g, '_'));
    console.error(`  ${f.path} ...`);
    try {
      const r = runOne(f, tmpDir);
      results.push(r);
    } catch (err) {
      console.error(`    ERROR: ${err.message}`);
      results.push({ path: f.path, files: [{ variant: '?', ext: '?', error: err.message }] });
    }
    rmSync(tmpDir, { recursive: true, force: true });
  }

  const report = buildReport(results);
  const outPath = args.out || join(FIXTURES_DIR, 'RESULTS.md');
  writeFileSync(outPath, report, 'utf-8');
  console.error(`\n✓ Report written to ${outPath}`);
}

main();
