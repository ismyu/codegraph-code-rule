// 正例: 显式接口 + 构造器注入 —— 每个服务的依赖链完整可追踪

// ✅ 显式接口定义（小接口原则）
export interface UserRepository {
  findById(id: string): Promise<unknown>;
  insert(data: { name: string; email: string }): Promise<unknown>;
  list(): Promise<unknown[]>;
}

export interface CacheClient {
  get(key: string): unknown;
  set(key: string, value: unknown): void;
}

export interface Logger {
  info(msg: string): void;
  error(msg: string): void;
}

export interface Mailer {
  send(to: string, subject: string, body: string): void;
}

// ✅ 私有实现（具名，codegraph 能识别）
export class PostgresUserRepository implements UserRepository {
  findById(id: string): Promise<unknown> { return Promise.resolve(null); }
  insert(data: { name: string; email: string }): Promise<unknown> { return Promise.resolve(data); }
  list(): Promise<unknown[]> { return Promise.resolve([]); }
}

export class RedisCache implements CacheClient {
  get(key: string): unknown { return null; }
  set(key: string, value: unknown): void { undefined; }
}

export class ConsoleLogger implements Logger {
  info(msg: string): void { undefined; }
  error(msg: string): void { undefined; }
}

export class SmtpMailer implements Mailer {
  send(to: string, subject: string, body: string): void { undefined; }
}

// ✅ 业务类通过构造函数注入 —— call graph 完整
export class UserService {
  constructor(
    private repo: UserRepository,
    private cache: CacheClient,
    private logger: Logger,
    private mailer: Mailer,
  ) {}

  async getUser(id: string): Promise<unknown> {
    return this.cache.get(`user:${id}`) ?? this.repo.findById(id);
  }

  async createUser(name: string, email: string): Promise<unknown> {
    const user = await this.repo.insert({ name, email });
    this.cache.set(`user:${user}`, user);
    this.logger.info(`user created: ${user}`);
    this.mailer.send(email, 'welcome', 'hi');
    return user;
  }

  async updateUser(id: string, data: unknown): Promise<unknown> {
    await this.repo.insert(data as { name: string; email: string });
    this.cache.set(`user:${id}`, data);
    return data;
  }

  async deleteUser(id: string): Promise<void> {
    this.cache.set(`user:${id}`, null);
    this.logger.info(`user deleted: ${id}`);
  }

  async listUsers(): Promise<unknown[]> {
    return this.repo.list();
  }
}

// ✅ 工厂函数显示 DI 链
export function buildUserService(): UserService {
  return new UserService(
    new PostgresUserRepository(),
    new RedisCache(),
    new ConsoleLogger(),
    new SmtpMailer(),
  );
}