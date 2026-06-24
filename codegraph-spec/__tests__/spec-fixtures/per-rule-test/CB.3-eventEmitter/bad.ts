const handlers: Record<string, Function> = {};
function onLogin() {}
handlers['login'] = onLogin;
function emit() { (handlers['login'] as any)(); }
