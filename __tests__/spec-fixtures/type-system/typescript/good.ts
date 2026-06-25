// __tests__/spec-fixtures/type-system/typescript/good.ts
// 正例：遵守类型系统规范

// ✅ 规则 4.1: 公共 API 有显式类型
export interface UserRepository {
  findById(id: string): Promise<User | null>;
  save(user: User): Promise<User>;
}

export interface Logger {
  info(message: string): void;
}

export class UserServiceGood {
  constructor(
    private readonly repository: UserRepository,
    private readonly logger: Logger,
  ) {}

  async findById(id: string): Promise<User | null> {
    return this.repository.findById(id);
  }
}

// ✅ 规则 4.2: unknown + 类型守卫
export interface AppConfig {
  apiKey: string;
  baseUrl: string;
}

function isAppConfig(obj: unknown): obj is AppConfig {
  return typeof obj === 'object'
    && obj !== null
    && 'apiKey' in obj
    && 'baseUrl' in obj;
}

export function parseConfigGood(raw: unknown): AppConfig {
  if (!isAppConfig(raw)) {
    throw new Error('Invalid config');
  }
  return raw;
}

// ✅ 规则 4.3: 显式 implements
export class PostgresUserRepositoryGood implements UserRepository {
  async findById(id: string): Promise<User | null> {
    return null;
  }

  async save(user: User): Promise<User> {
    return user;
  }
}

// ✅ 规则 4.7: 依赖注入
export class InjectedDepsServiceGood {
  constructor(
    private readonly db: Database,
    private readonly logger: Logger,
  ) {}

  async findById(id: string): Promise<User | null> {
    return this.db.users.findById(id);
  }
}

// ✅ 规则 4.6: enum 代替字符串联合
export enum OrderStatusGood {
  Draft = 'draft',
  Pending = 'pending',
  Confirmed = 'confirmed',
  Shipped = 'shipped',
  Cancelled = 'cancelled',
}

// 支撑类型
export interface User {
  id: string;
  email: string;
  createdAt: Date;
}

export interface Database {
  users: UserRepository;
}