class Foo { create() {} }
class Bar { foo() { return new Foo().create(); } }  // 跨 class 引用
