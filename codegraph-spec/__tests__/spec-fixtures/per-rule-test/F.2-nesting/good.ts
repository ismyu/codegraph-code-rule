export function process(o: any): any {
  if (!o) return null;
  if (!o.items?.length) return null;
  if (!o.userId) return null;
  return o;
}
