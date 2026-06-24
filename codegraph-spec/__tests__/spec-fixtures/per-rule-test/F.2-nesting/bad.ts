export function process(o: any): any {
  if (o) {
    if (o.items) {
      if (o.items.length) {
        if (o.userId) {
          return o;
        }
      }
    }
  }
  return null;
}
