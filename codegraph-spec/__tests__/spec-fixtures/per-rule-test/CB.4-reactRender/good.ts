class Counter extends React.Component {
  state = { count: 0 };
  increment() { this.setState({ count: this.state.count + 1 }); }
  decrement() { this.setState({ count: this.state.count - 1 }); }
  reset() { this.setState({ count: 0 }); }
  render() { return this.state.count; }
}
