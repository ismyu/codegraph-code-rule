export class CommandHandler {
  execute(action: string, data: any) {
    switch (action) {
      case 'create': return this.create(data);
      case 'update': return this.update(data);
      case 'delete': return this.delete(data);
    }
  }
  private create(data: any) { return 'created'; }
  private update(data: any) { return 'updated'; }
  private delete(data: any) { return 'deleted'; }
}
