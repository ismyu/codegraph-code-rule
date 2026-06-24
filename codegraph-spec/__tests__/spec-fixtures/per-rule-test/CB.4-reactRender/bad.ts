class Counter extends React.Component {
  state = { count: 0 };
  increment() { this.applyUpdate({ count: this.state.count + 1 }); }  // 不是 setState
  applyUpdate(s: any) { Object.assign(this.state, s); }
  render() { return this.state.count; }
}
