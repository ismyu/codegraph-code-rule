// 显式具名重导出
class UserService { static findById(id: string): any { return null; } }
class OrderService { static create(): any { return null; } }
class PaymentService { static charge(): any { return null; } }
export { UserService, OrderService, PaymentService };
