class Pipeline {
  private items: any[] = [];       // 字段名 items
  register(x: any) { this.items.push(x); }
  process() { this.streams.forEach((s: any) => s.process()); }  // 字段名 streams (不匹配)
}
