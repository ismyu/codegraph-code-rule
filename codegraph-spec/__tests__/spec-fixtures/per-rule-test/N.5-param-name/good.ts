export function applyDiscount(order: any, discountCode: string): any {
  return { ...order, discountCode };
}
