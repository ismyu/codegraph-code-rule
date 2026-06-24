// 反例 B2: string union 代替 enum
//
// 验证目标：type Status = 'pending' | 'active' 不展开 enum_member 节点

// ❌ string union —— codegraph 看到 1 个 type_alias 节点，看不到 'pending' / 'active' / 'done'
type Status = 'pending' | 'active' | 'done' | 'archived';
type Priority = 'low' | 'medium' | 'high' | 'urgent';

// ❌ 用 string literal 比较，codegraph 看不到 case 分支对应的具名函数
function handleStatus(s: Status): string {
  switch (s) {
    case 'pending': return 'waiting';
    case 'active': return 'running';
    case 'done': return 'finished';
    case 'archived': return 'deleted';
  }
}

// ❌ 业务对象用 union 字段
interface Task {
  id: string;
  status: Status;
  priority: Priority;
}

const sampleTasks: Task[] = [
  { id: '1', status: 'pending', priority: 'low' },
  { id: '2', status: 'active', priority: 'high' },
];