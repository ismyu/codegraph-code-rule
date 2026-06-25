import { EventEmitter } from 'events';
const bus = new EventEmitter();
function onLogin() {}
bus.on('login', onLogin);
bus.on('login', function namedHandler() {});
bus.emit('login');
