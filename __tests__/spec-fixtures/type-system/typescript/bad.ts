// __tests__/spec-fixtures/type-system/typescript/bad.ts
// 反例：违反类型系统规范

// ❌ 规则 4.1: 公共 API 无类型注解
export class UserServiceBad {
  // ❌ 字段无类型
  private repository;
  private logger;

  // ❌ 构造参数无类型
  constructor(deps) {
    this.repository = deps.repository;
    this.logger = deps.logger;
  }

  // ❌ 参数和返回无类型
  async findById(id) {
    return this.repository.findById(id);
  }
}

// ❌ 规则 4.2: any 滥用
export function parseConfigBad(raw: any): any {
  return raw;
}

export function getDataBad(): any {
  return null;
}

// ❌ 规则 4.3: 鸭子类型（无 implements）
export class PostgresUserRepositoryBad {
  async findById(id: string): Promise<any> {
    return null;
  }
  async save(entity: any): Promise<any> {
    return entity;
  }
}

// ❌ 规则 4.7: 全局单例依赖
import { db } from './db';
import { logger } from './logger';

export class GlobalDepsServiceBad {
  async findById(id: string): Promise<any> {
    return db.users.findById(id);
  }

  logInfo(msg: string): void {
    logger.info(msg);
  }
}

// ❌ 规则 4.6: 字符串联合代替 enum
export type OrderStatusBad = 'draft' | 'pending' | 'confirmed' | 'shipped' | 'cancelled';