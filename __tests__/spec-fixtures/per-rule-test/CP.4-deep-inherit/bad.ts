export class BaseService { base() {} }
export class UserService1 extends BaseService { user() {} }
export class UserService2 extends UserService1 { user2() {} }
export class UserService3 extends UserService2 { user3() {} }
export class UserService4 extends UserService3 { user4() {} }
