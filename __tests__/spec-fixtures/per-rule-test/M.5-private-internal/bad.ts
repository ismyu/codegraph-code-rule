// 公共文件 + 私有 helper 混合
export function publicFunc(): void { privateHelper(); }
function privateHelper(): void {}
function _privateHelperForOrderService(): void {}
export function anotherPublic(): void {}
