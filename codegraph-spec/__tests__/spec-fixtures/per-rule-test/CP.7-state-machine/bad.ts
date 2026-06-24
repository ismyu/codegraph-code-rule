export class Order {
  status: string = 'draft';
  items: any[] = [];
  paymentConfirmed: boolean = false;
  ship() {
    if (this.status === 'draft' && this.items.length > 0) this.status = 'pending';
    if (this.status === 'pending' && this.paymentConfirmed) this.status = 'shipped';
  }
}
