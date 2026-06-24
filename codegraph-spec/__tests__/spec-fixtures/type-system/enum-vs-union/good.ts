// 正例: enum + 转移表 —— 每个 enum_member 都是独立节点

// ✅ enum 展开 4 个 enum_member 节点（Pending/Active/Done/Archived）
export enum Status {
  Pending = 'pending',
  Active = 'active',
  Done = 'done',
  Archived = 'archived',
}

export enum Priority {
  Low = 'low',
  Medium = 'medium',
  High = 'high',
  Urgent = 'urgent',
}

// ✅ 转移表（call graph 完整）
const STATUS_LABEL: Record<Status, string> = {
  [Status.Pending]: 'waiting',
  [Status.Active]: 'running',
  [Status.Done]: 'finished',
  [Status.Archived]: 'deleted',
};

export function handleStatus(s: Status): string {
  return STATUS_LABEL[s];
}

// ✅ 业务对象用 enum 字段
export interface Task {
  id: string;
  status: Status;
  priority: Priority;
}

export const sampleTasks: Task[] = [
  { id: '1', status: Status.Pending, priority: Priority.Low },
  { id: '2', status: Status.Active, priority: Priority.High },
];