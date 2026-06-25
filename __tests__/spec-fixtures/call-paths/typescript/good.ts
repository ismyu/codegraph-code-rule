// __tests__/spec-fixtures/call-paths/typescript/good.ts
// 正例：遵守调用路径规范
// 验证：codegraph 能追踪的调用关系

// ✅ 规则 5.1: 函数引用
export function startWithReference(handler: () => void): void {
  setTimeout(handler, 1000);
}

// ✅ 规则 5.2: 依赖注入
export interface PaymentService {
  charge(amount: number): Promise<{ id: string; amount: number }>;
}
export interface InventoryService {
  reserve(items: string[]): Promise<{ id: string; items: string[] }>;
}

export class OrderServiceGood {
  constructor(
    private readonly paymentService: PaymentService,
    private readonly inventoryService: InventoryService,
  ) {}

  async place(orderId: string, amount: number): Promise<unknown> {
    const payment = await this.paymentService.charge(amount);
    const inventory = await this.inventoryService.reserve(['item1']);
    return { orderId, payment, inventory };
  }
}

// ✅ 规则 5.3: 直接调用 / switch
export type CommandType = 'create' | 'update' | 'delete';

export class DirectDispatchGood {
  execute(type: CommandType): string {
    switch (type) {
      case 'create': return this.create();
      case 'update': return this.update();
      case 'delete': return this.delete();
    }
  }

  private create(): string { return 'created'; }
  private update(): string { return 'updated'; }
  private delete(): string { return 'deleted'; }
}

// ✅ 规则 5.7: 显式状态机
export enum OrderStatus {
  Draft = 'draft',
  Pending = 'pending',
  Confirmed = 'confirmed',
  Shipped = 'shipped',
  Cancelled = 'cancelled',
}

const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.Draft]: [OrderStatus.Pending, OrderStatus.Cancelled],
  [OrderStatus.Pending]: [OrderStatus.Confirmed, OrderStatus.Cancelled],
  [OrderStatus.Confirmed]: [OrderStatus.Shipped, OrderStatus.Cancelled],
  [OrderStatus.Shipped]: [],
  [OrderStatus.Cancelled]: [],
};

export class OrderStateGood {
  constructor(public status: OrderStatus) {}

  transitionTo(next: OrderStatus): void {
    const allowed = ORDER_TRANSITIONS[this.status];
    if (!allowed.includes(next)) {
      throw new Error(`Cannot transition from ${this.status} to ${next}`);
    }
    this.status = next;
  }
}

// ✅ 规则 5.8: 错误显式传播
export class OrderNotFoundError extends Error {
  constructor(public readonly orderId: string) {
    super(`Order ${orderId} not found`);
    this.name = 'OrderNotFoundError';
  }
}

export class ErrorExplicitGood {
  async findOrder(orderId: string): Promise<{ id: string }> {
    try {
      // 假装查询
      return { id: orderId };
    } catch (err) {
      throw new OrderNotFoundError(orderId);
    }
  }
}

// ✅ 规则 5.5: Express 框架识别
export interface Request {
  method: string;
  path: string;
}
export interface Response {
  send(body: string): void;
}

export class OrderControllerGood {
  // Express 风格的方法签名
  listOrders(req: Request, res: Response): void {
    res.send('list orders');
  }

  createOrder(req: Request, res: Response): void {
    res.send('create order');
  }
}