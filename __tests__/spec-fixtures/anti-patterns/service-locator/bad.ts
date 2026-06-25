// 反例 A2: 服务定位器切断追踪
//
// 验证目标：全局 Services.foo() 让 codegraph 完全看不到调用关系

// ❌ 包级 service locator —— 所有依赖关系都从这个聚合对象出发
export const Services = {
  db: {
    query: (_sql: string): unknown => null,
    insert: (_table: string, _data: unknown): unknown => null,
  },
  cache: {
    get: (_key: string): unknown => null,
    set: (_key: string, _value: unknown): void => undefined,
  },
  logger: {
    info: (_msg: string): void => undefined,
    error: (_msg: string): void => undefined,
  },
  mailer: {
    send: (_to: string, _subject: string, _body: string): void => undefined,
  },
};

// ❌ 这 5 个业务函数全部通过 Services.foo() 调依赖 —— call graph 完全断裂
export function getUser(id: string): unknown {
  return Services.cache.get(`user:${id}`) ?? Services.db.query(`SELECT * FROM users WHERE id='${id}'`);
}

export function createUser(name: string, email: string): unknown {
  const user = Services.db.insert('users', { name, email });
  Services.cache.set(`user:${user}`, user);
  Services.logger.info(`user created: ${user}`);
  Services.mailer.send(email, 'welcome', 'hi');
  return user;
}

export function updateUser(id: string, data: unknown): unknown {
  Services.db.insert('users', data);
  Services.cache.set(`user:${id}`, data);
  return data;
}

export function deleteUser(id: string): void {
  Services.cache.set(`user:${id}`, null);
  Services.logger.info(`user deleted: ${id}`);
}

export function listUsers(): unknown[] {
  return Services.db.query('SELECT * FROM users') as unknown[];
}