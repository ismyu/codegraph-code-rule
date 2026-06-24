export class CommandHandler {
  execute(cmd: any) {
    switch (cmd.type) {
      case 'create': return this.create(cmd);
      case 'update': return this.update(cmd);
      case 'cancel': return this.cancel(cmd);
    }
  }
  private create(cmd: any) { return 'created'; }
  private update(cmd: any) { return 'updated'; }
  private cancel(cmd: any) { return 'cancelled'; }
}
