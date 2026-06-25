// 通配聚合 - 子模块有大量 class, 这里只 inline 部分
class UserService { static findById(id: string): any { return null; } }
class OrderService { static create(): any { return null; } }
class PaymentService { static charge(): any { return null; } }
export { UserService, OrderService, PaymentService };
