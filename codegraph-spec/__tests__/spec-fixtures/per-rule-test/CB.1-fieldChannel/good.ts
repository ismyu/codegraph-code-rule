class EventBus {
  private listeners: any[] = [];
  onUpdate(fn: () => void) { this.listeners.push(fn); }
  trigger() { this.listeners.forEach(l => l()); }
  dispatch() { this.listeners.forEach(l => l()); }
}
const bus = new EventBus();
class Component {
  refresh() { bus.onUpdate(this.refresh); }
}
