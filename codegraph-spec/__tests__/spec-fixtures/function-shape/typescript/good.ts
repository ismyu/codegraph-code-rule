/**
 * 正例: 把 processOrder 拆成 5 个职责单一的 private method，
 * 每个 ≤ 30 行，主函数变成"组装器"（7 行）。
 */

export interface Order {
  id: string;
  userId: string;
  items: Array<{ sku: string; qty: number; price: number }>;
  couponCode?: string;
  shippingAddress: string;
}

export interface OrderResult {
  orderId: string;
  finalPrice: number;
  estimatedDelivery: string;
}

export class OrderProcessor {
  async processOrder(order: Order): Promise<OrderResult> {
    this.validate(order);
    const finalPrice = this.priceOrder(order);
    await this.persist(order, finalPrice);
    await this.notify(order, finalPrice);
    this.log(order, finalPrice);
    return { orderId: order.id, finalPrice, estimatedDelivery: '3-5 business days' };
  }

  private validate(order: Order): void {
    if (!order.id) throw new Error('order.id required');
    if (!order.userId) throw new Error('order.userId required');
    if (!order.items?.length) throw new Error('order.items empty');
    for (const it of order.items) {
      if (!it.sku) throw new Error('item.sku required');
      if (it.qty <= 0) throw new Error('item.qty must be positive');
      if (it.price < 0) throw new Error('item.price must be non-negative');
    }
    if (!order.shippingAddress) throw new Error('order.shippingAddress required');
  }

  private priceOrder(order: Order): number {
    const subtotal = order.items.reduce((sum, it) => sum + it.qty * it.price, 0);
    const discount = this.calculateDiscount(order.couponCode, subtotal);
    const tax = (subtotal - discount) * 0.08;
    const shipping = subtotal > 50 ? 0 : 9.99;
    return subtotal - discount + tax + shipping;
  }

  private calculateDiscount(coupon: string | undefined, subtotal: number): number {
    if (coupon === 'SAVE10') return subtotal * 0.1;
    if (coupon === 'SAVE20') return subtotal * 0.2;
    if (coupon === 'FREESHIP') return 5;
    return 0;
  }

  private async persist(order: Order, total: number): Promise<void> {
    await db.orders.insert({
      id: order.id,
      userId: order.userId,
      items: order.items,
      total,
      status: 'pending',
      createdAt: new Date(),
    });
  }

  private async notify(order: Order, total: number): Promise<void> {
    await email.send({
      to: order.userId,
      subject: 'Order confirmed',
      body: `Your order ${order.id} has been confirmed. Total: $${total.toFixed(2)}`,
    });
    await slack.notify('#orders', `New order ${order.id}: $${total.toFixed(2)}`);
  }

  private log(order: Order, total: number): void {
    console.log(`[order] ${order.id} processed: $${total.toFixed(2)}`);
    metrics.increment('orders.processed');
    metrics.histogram('order.value', total);
  }
}
