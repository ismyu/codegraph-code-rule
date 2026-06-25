/**
 * 反例 A11: 巨型函数
 *
 * 把 validation + pricing + persistence + notification + logging
 * 全塞进一个函数，body 超 100 行。
 * 规范要求：函数 ≤ 50 行。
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

export async function processOrder(order: Order): Promise<OrderResult> {
  // 1. validation
  if (!order.id) throw new Error('order.id required');
  if (!order.userId) throw new Error('order.userId required');
  if (!order.items || order.items.length === 0) throw new Error('order.items empty');
  for (const it of order.items) {
    if (!it.sku) throw new Error('item.sku required');
    if (it.qty <= 0) throw new Error('item.qty must be positive');
    if (it.price < 0) throw new Error('item.price must be non-negative');
  }
  if (!order.shippingAddress) throw new Error('order.shippingAddress required');

  // 2. pricing
  let subtotal = 0;
  for (const it of order.items) {
    subtotal += it.qty * it.price;
  }
  let discount = 0;
  if (order.couponCode === 'SAVE10') {
    discount = subtotal * 0.1;
  } else if (order.couponCode === 'SAVE20') {
    discount = subtotal * 0.2;
  } else if (order.couponCode === 'FREESHIP') {
    discount = 5;
  }
  const tax = (subtotal - discount) * 0.08;
  const shipping = subtotal > 50 ? 0 : 9.99;
  const finalPrice = subtotal - discount + tax + shipping;

  // 3. persistence
  const saved = await db.orders.insert({
    id: order.id,
    userId: order.userId,
    items: order.items,
    total: finalPrice,
    status: 'pending',
    createdAt: new Date(),
  });

  // 4. notification
  await email.send({
    to: order.userId,
    subject: 'Order confirmed',
    body: `Your order ${order.id} has been confirmed. Total: $${finalPrice.toFixed(2)}`,
  });
  await slack.notify('#orders', `New order ${order.id}: $${finalPrice.toFixed(2)}`);

  // 5. logging
  console.log(`[order] ${order.id} processed: $${finalPrice.toFixed(2)}`);
  metrics.increment('orders.processed');
  metrics.histogram('order.value', finalPrice);

  // 6. result
  return {
    orderId: order.id,
    finalPrice,
    estimatedDelivery: '3-5 business days',
  };
}
