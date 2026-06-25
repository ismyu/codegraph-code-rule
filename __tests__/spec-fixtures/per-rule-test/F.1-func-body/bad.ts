export function processOrder(order: any): any {
  if (!order) throw new Error('empty');
  if (!order.id) throw new Error('no id');
  if (!order.items) throw new Error('no items');
  const user = { id: order.userId, name: 'unknown' };
  const subtotal = order.items.reduce((s: number, i: any) => s + i.price * i.qty, 0);
  const tax = subtotal * 0.1;
  const total = subtotal + tax;
  const result = { orderId: order.id, userId: user.id, total, status: 'pending' };
  console.log('processed', result);
  return result;
}
