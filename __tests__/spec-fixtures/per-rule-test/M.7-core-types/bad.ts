// 核心类型放叶子位置（utils/）
export namespace utils {
  export type UserId = string;
  export type OrderId = string;
  export interface User { id: UserId; }
  export interface Order { id: OrderId; }
}
