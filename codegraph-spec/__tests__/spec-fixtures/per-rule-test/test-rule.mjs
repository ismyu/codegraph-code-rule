#!/usr/bin/env node
/**
 * 单条规则测试 harness v2（信息完整性标准）
 *
 * 用法：
 *   node test-rule.mjs <fixture-name> <bad-file> <good-file> <query1> [query2] ...
 *
 * 输出：bad/good 各跑一遍 query，输出 top-K 结果（symbol + qualified + file）
 * 判断标准：人工对比 —— bad 缺失/错误 vs good 正确 → 进 CLAUDE.md
 */
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, cpSync, existsSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
// 支持 --lang=<py|ts|java> 参数
let langFilter = null;
const positional = [];
for (const a of args) {
  if (a.startsWith('--lang=')) langFilter = a.slice('--lang='.length);
  else positional.push(a);
}
const [fixtureName, badRel, goodRel, ...queries] = positional;
if (!fixtureName || !badRel || !goodRel || queries.length === 0) {
  console.error('用法: node test-rule.mjs <fixture-name> <bad-file> <good-file> <query1> [query2] ... [--lang=py|java]');
  process.exit(1);
}

// test-rule.mjs 自身就在 per-rule-test/ 下 —— PER_RULE_DIR 就是 import.meta.dirname
const PER_RULE_DIR = dirname(fileURLToPath(import.meta.url));

function runQuery(workDir, query, limit = 5) {
  let cmd, parseResults;
  if (query.startsWith('callers:')) {
    const sym = query.slice(7);
    cmd = `codegraph callers -p "${workDir}" -l ${limit} -j "${sym.replace(/"/g, '\\"')}"`;
    parseResults = (data) => data.callers || [];
  } else if (query.startsWith('callees:')) {
    const sym = query.slice(7);
    cmd = `codegraph callees -p "${workDir}" -l ${limit} -j "${sym.replace(/"/g, '\\"')}"`;
    parseResults = (data) => data.callees || [];
  } else {
    cmd = `codegraph query -p "${workDir}" -l ${limit} -j "${query.replace(/"/g, '\\"')}"`;
    parseResults = (data) => Array.isArray(data) ? data : (data.results || data.nodes || []);
  }
  let out;
  try {
    out = execSync(cmd, { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (e) {
    const combined = (e.stdout?.toString() || '') + (e.stderr?.toString() || '') + (e.message || '');
    if (/not found|No results/i.test(combined)) return [];
    return [{ error: combined.split('\n').find(l => l.trim()) || e.message }];
  }
  let data;
  try {
    data = JSON.parse(out);
  } catch (parseErr) {
    if (/not found|No results/i.test(out)) return [];
    return [{ error: 'JSON parse error: ' + parseErr.message.split('\n')[0] }];
  }
  const raw = parseResults(data);
  return raw.map(item => {
    const r = item.node || item;
    return {
      name: r.name || r.symbol || '?',
      kind: r.kind || r.type || '?',
      qualified: r.qualifiedName || r.qualified_name || '',
      file: r.filePath || r.file_path || r.path || '',
    };
  });
}

function indexFixture(srcPath) {
  const tmp = mkdtempSync(join(tmpdir(), 'cg-'));
  const work = join(tmp, 'proj');
  const stat = statSync(srcPath);
  if (stat.isDirectory()) {
    // 整个目录复制
    mkdirSync(work, { recursive: true });
    for (const f of readdirSync(srcPath)) {
      cpSync(join(srcPath, f), join(work, f));
    }
  } else {
    cpSync(srcPath, join(work, srcPath));
  }
  try {
    execSync(`codegraph init "${work}"`, { stdio: 'pipe' });
    execSync(`codegraph index "${work}"`, { stdio: 'pipe' });
  } catch (e) {
    console.error(`  [index error] ${e.stderr?.toString() || e.message}`);
  }
  return tmp;
}

const badPath = join(PER_RULE_DIR, badRel);
const goodPath = join(PER_RULE_DIR, goodRel);
if (!existsSync(badPath) || !existsSync(goodPath)) {
  console.error(`fixture 不存在: ${badPath} 或 ${goodPath}`);
  process.exit(1);
}

console.log(`\n=== ${fixtureName} ===`);
console.log(`bad:  ${badRel}`);
console.log(`good: ${goodRel}`);

const badTmp = indexFixture(badPath);
const goodTmp = indexFixture(goodPath);
const badWork = join(badTmp, 'proj');
const goodWork = join(goodTmp, 'proj');

for (const q of queries) {
  console.log(`\n--- query: "${q}" ---`);
  console.log('  bad:');
  const bad = runQuery(badWork, q);
  if (bad.length === 0) console.log('    (no results)');
  bad.forEach((r, i) => {
    if (r.error) console.log(`    [${i}] ERROR: ${r.error}`);
    else console.log(`    [${i}] ${r.kind} ${r.qualified || r.name} (${r.file.split('/').pop()})`);
  });
  console.log('  good:');
  const good = runQuery(goodWork, q);
  if (good.length === 0) console.log('    (no results)');
  good.forEach((r, i) => {
    if (r.error) console.log(`    [${i}] ERROR: ${r.error}`);
    else console.log(`    [${i}] ${r.kind} ${r.qualified || r.name} (${r.file.split('/').pop()})`);
  });
}

// 清理
try { rmSync(badTmp, { recursive: true, force: true }); } catch {}
try { rmSync(goodTmp, { recursive: true, force: true }); } catch {}
