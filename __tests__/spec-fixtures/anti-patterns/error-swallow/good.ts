// 正例: 自定义 error 类型 + errors.As 模式 + 显式传播

// ✅ 自定义 error 类型（codegraph 能索引）
export class NotFoundError extends Error {
  constructor(public resource: string) {
    super(`${resource} not found`);
  }
}

export class ValidationError extends Error {
  constructor(public field: string) {
    super(`${field} invalid`);
  }
}

export class DatabaseError extends Error {
  constructor(public query: string, public cause: Error) {
    super(`DB query failed: ${query}`);
  }
}

// ✅ 依赖通过构造器注入
export interface DbClient { query(sql: string): unknown; }
export interface FileClient { readFileSync(path: string): string; }
export interface Logger { error(msg: string, err?: Error): void; }
export interface Mailer { send(to: string, subject: string, body: string): void; }

export class UserService {
  constructor(
    private db: DbClient,
    private logger: Logger,
  ) {}

  // ✅ 抛类型化 error，让上层用 errors.As 模式匹配
  async fetchUser(id: string): Promise<unknown> {
    try {
      return this.db.query(`SELECT * FROM users WHERE id='${id}'`);
    } catch (e) {
      this.logger.error('user fetch failed', e as Error);
      throw new DatabaseError(`SELECT user ${id}`, e as Error);
    }
  }

  async parseConfig(json: string): Promise<unknown> {
    try {
      return JSON.parse(json);
    } catch (e) {
      throw new ValidationError('json');  // 保留类型信息
    }
  }

  async loadFile(path: string): Promise<string> {
    try {
      return this.file.readFileSync(path);
    } catch (e) {
      throw new NotFoundError(`file:${path}`);  // 语义化错误
    }
  }

  // 注入 lazy
  private get file(): FileClient {
    return (this as any)._file ?? ((this as any)._file = require('./file-client'));
  }
}

// ✅ 调用方用 instanceof 分流
export async function handleRequest(userService: UserService, orderId: string): Promise<unknown> {
  try {
    const order = await userService.fetchUser(orderId);
    return { ok: true, data: order };
  } catch (e) {
    if (e instanceof NotFoundError) return { ok: false, code: 404 };
    if (e instanceof ValidationError) return { ok: false, code: 400 };
    if (e instanceof DatabaseError) return { ok: false, code: 500 };
    throw e;  // 未预期的 error 继续传播
  }
}

declare function require(id: string): unknown;