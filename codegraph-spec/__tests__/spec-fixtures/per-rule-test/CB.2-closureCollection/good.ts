class Pipeline {
  private streams: any[] = [];
  add(s: any) { this.streams.push(s); }
  run() { this.streams.forEach(s => s.process()); }
}
class Source { process() {} }
const p = new Pipeline();
const s1 = new Source();
const s2 = new Source();
p.add(s1);
p.add(s2);
