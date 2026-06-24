export function filterItems(items: any[]): any[] {
  return items.filter((item) => {
    if (!item.id) return false;
    if (!item.price || item.price < 0) return false;
    if (!item.stock) return false;
    if (item.category === 'discontinued') return false;
    return true;
  });
}
