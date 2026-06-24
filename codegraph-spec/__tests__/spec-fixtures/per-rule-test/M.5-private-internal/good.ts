// 私有 helper 移出文件
function publicFunc(): void { privateHelper(); }
function anotherPublic(): void { privateHelper(); }
function privateHelper(): void {}
export { publicFunc, anotherPublic };
