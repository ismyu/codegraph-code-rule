const handlers: Record<string, Function> = {
  create: (cmd: any) => 'created',
  update: (cmd: any) => 'updated',
  cancel: (cmd: any) => 'cancelled',
};
export function execute(cmd: any) { return handlers[cmd.type](cmd); }
