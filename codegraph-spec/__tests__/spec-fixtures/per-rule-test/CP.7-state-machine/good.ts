export enum OrderStatus { Draft = 'draft', Pending = 'pending', Shipped = 'shipped', Cancelled = 'cancelled' }
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.Draft]: [OrderStatus.Pending, OrderStatus.Cancelled],
  [OrderStatus.Pending]: [OrderStatus.Shipped, OrderStatus.Cancelled],
  [OrderStatus.Shipped]: [],
  [OrderStatus.Cancelled]: [],
};
export class Order {
  status: OrderStatus = OrderStatus.Draft;
  transitionTo(next: OrderStatus) {
    if (!TRANSITIONS[this.status].includes(next)) throw new Error('invalid');
    this.status = next;
  }
}
