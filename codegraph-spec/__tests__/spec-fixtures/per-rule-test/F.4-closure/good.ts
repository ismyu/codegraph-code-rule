export class ItemFilter {
  filter(items: any[]): any[] { return items.filter(this.isValid); }
  private isValid = (item: any): boolean => {
    if (!item.id) return false;
    if (!item.price || item.price < 0) return false;
    if (!item.stock) return false;
    if (item.category === 'discontinued') return false;
    return true;
  };
}
