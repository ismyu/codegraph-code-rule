// 反例 A4: 字符串 callback + 动态属性访问
//
// 验证目标：setTimeout('fn', ms) / obj[name]() 完全切断 call graph

// ❌ 字符串 callback（codegraph 解析不到 fn 的标识符引用）
function main() {
  setTimeout('cleanupExpired', 5000);
  setInterval('pollQueue', 1000);
  setImmediate('flushBuffer');
}

// ❌ 字符串 callback 配 on/off
declare const emitter: { on(event: string, cb: string): void };
function setupHandlers() {
  emitter.on('ready', 'onReady');
  emitter.on('error', 'onError');
}

function onReady(): void {}
function onError(err: Error): void {}
function cleanupExpired(): void {}
function pollQueue(): void {}
function flushBuffer(): void {}

// ❌ 动态属性访问 —— codegraph 完全看不到调用的方法
const handlers = {
  create: (d: unknown) => d,
  update: (d: unknown) => d,
  delete: (d: unknown) => d,
};
function dispatch(action: 'create' | 'update' | 'delete', data: unknown): unknown {
  // ❌ handlers[action] 是动态查找，codegraph 解析不到 'create'/'update'/'delete' 这三个具名函数
  return handlers[action](data);
}

// ❌ 字符串索引导入（动态模块加载）
declare const require: (id: string) => unknown;
function loadStrategy(name: string): unknown {
  return require(`./strategies/${name}`);
}

// ❌ eval 切断一切
function runUserCode(code: string): unknown {
  return eval(code);  // 完全不可追踪
}