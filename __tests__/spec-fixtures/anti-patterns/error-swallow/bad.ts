// 反例 A7: 错误吞掉切断追踪
//
// 验证目标：空 catch / generic catch 让 codegraph 看不到错误处理路径

// ❌ 字符串 error + 空 catch —— 错误类型完全丢失
export function fetchUser(id: string): unknown {
  try {
    return Services.db.query(`SELECT * FROM users WHERE id='${id}'`);
  } catch (e) {
    return null;  // 静默吞掉
  }
}

// ❌ generic catch + 重新包装成字符串
export function parseConfig(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch (e) {
    throw new Error('parse failed');  // 原始 error 信息丢失
  }
}

// ❌ if 链处理所有 error，不分类
export function loadFile(path: string): string {
  let content: string;
  try {
    content = Services.fs.readFileSync(path);
  } catch (e) {
    Services.logger.error('file load failed');
    content = '';  // 错误归一化，丢失类型
  }
  return content;
}

// ❌ 业务函数层层 catch 但都不传播
export function processOrder(orderId: string): unknown {
  try {
    const order = Services.db.query(`SELECT * FROM orders WHERE id='${orderId}'`);
    if (!order) {
      throw new Error('order not found');
    }
    Services.mailer.send('user@example.com', 'order confirmed', '');
    return order;
  } catch (e) {
    Services.logger.error('order processing failed');
    return null;
  }
}

// 模拟依赖（避免依赖具体模块）
declare const Services: {
  db: { query: (sql: string) => unknown };
  fs: { readFileSync: (path: string) => string };
  logger: { error: (msg: string) => void };
  mailer: { send: (to: string, subject: string, body: string) => void };
};