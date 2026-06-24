// domain 只依赖 interface
export interface OrderRepository {
  save(order: Order): Promise<void>;
}
export class Order {
  id: string = '';
  constructor(private readonly repo: OrderRepository) {}
  async save(): Promise<void> { await this.repo.save(this); }
}
