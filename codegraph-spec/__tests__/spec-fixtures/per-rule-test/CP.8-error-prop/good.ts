export class NotFoundError extends Error { constructor(public id: string) { super('not found'); this.name = 'NotFoundError'; } }
export function fetchUser(id: string): any {
  const u = loadFromDb(id);
  if (!u) throw new NotFoundError(id);
  return u;
}
function loadFromDb(id: string): any { return null; }
