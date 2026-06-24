export function createOrder(input: Omit<any, 'id' | 'createdAt'> & { status?: 'draft' | 'pending' }): any { return input; }
