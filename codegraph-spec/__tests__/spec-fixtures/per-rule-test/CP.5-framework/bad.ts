const routes: Record<string, Function> = { '/orders': () => 'orders' };
export function handle(req: any, res: any) {
  const h = routes[req.path];
  h(req, res);
}
