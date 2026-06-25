export class OrderProcessor {
  process(order: any): any {
    this.validate(order);
    const priced = this.price(order);
    return this.persist(priced);
  }
  private validate(order: any): void { if (!order) throw new Error('empty'); }
  private price(order: any): any { const sub = this.subtotal(order); return { ...order, total: sub * 1.1 }; }
  private persist(order: any): any { return { ...order, status: 'pending' }; }
  private subtotal(order: any): number { return 0; }
}
