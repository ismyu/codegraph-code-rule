// 正例: 静态引用 + 调度表 —— 每个 handler 都是独立节点

declare const emitter: { on(event: string, cb: () => void): void };
declare const setTimeout: (cb: () => void, ms: number) => unknown;
declare const setInterval: (cb: () => void, ms: number) => unknown;
declare const setImmediate: (cb: () => void) => unknown;

// ✅ 函数引用 —— 静态可追踪
function main(): void {
  setTimeout(cleanupExpired, 5000);
  setInterval(pollQueue, 1000);
  setImmediate(flushBuffer);
  emitter.on('ready', onReady);
  emitter.on('error', onError);
}

function onReady(): void {}
function onError(err: Error): void {}
function cleanupExpired(): void {}
function pollQueue(): void {}
function flushBuffer(): void {}

// ✅ 显式 dispatch 表（静态映射）
type Action = 'create' | 'update' | 'delete';

interface Handler {
  create(d: unknown): unknown;
  update(d: unknown): unknown;
  delete(d: unknown): unknown;
}

const handlers: Handler = {
  create: (d) => d,
  update: (d) => d,
  delete: (d) => d,
};

// ✅ switch 分发 —— codegraph 能看到每个 case 的具名调用
function dispatch(action: Action, data: unknown): unknown {
  switch (action) {
    case 'create': return handlers.create(data);
    case 'update': return handlers.update(data);
    case 'delete': return handlers.delete(data);
  }
}