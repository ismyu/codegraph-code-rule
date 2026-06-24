export function fetchUser(id: string): any {
  try { return loadFromDb(id); } catch (e) { return null; }
}
function loadFromDb(id: string): any { return null; }
