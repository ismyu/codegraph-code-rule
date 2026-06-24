export interface Order { id: string; createdAt: string; status: string; items: any[]; }
export type CreateOrderInput = Omit<Order, 'id' | 'createdAt'>;
export function createOrder(input: CreateOrderInput): Order { return { ...input, id: 'x', createdAt: '' }; }
