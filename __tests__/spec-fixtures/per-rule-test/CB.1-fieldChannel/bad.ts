class EventBus {
  private listeners: any[] = [];
  addHandler(h: any) { this.listeners.push(h); }  // 没用 REGISTRAR_NAME 命名
  fire() { this.listeners.forEach(l => l()); }   // dispatcher 名 OK
}
