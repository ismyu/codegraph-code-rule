export class Repository<TEntity, TId = string> {
  findById(id: TId): TEntity | null { return null; }
  save(entity: TEntity): TEntity { return entity; }
}
