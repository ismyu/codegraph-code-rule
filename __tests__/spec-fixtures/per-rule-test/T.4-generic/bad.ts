export class Repository<T, K = string> {
  findById(id: K): T | null { return null; }
  save(entity: T): T { return entity; }
}
