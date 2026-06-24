const handlers: Record<string, Function> = {
  create: (data: any) => 'created',
  update: (data: any) => 'updated',
  delete: (data: any) => 'deleted',
};
export class CommandHandler {
  execute(action: string, data: any) { return handlers[action](data); }
}
