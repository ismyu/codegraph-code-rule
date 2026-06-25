// 循环引用
class ClassA {
  doSomething(): ClassB { return new ClassB(); }
}
class ClassB {
  doSomethingElse(): ClassA { return new ClassA(); }
}
export { ClassA, ClassB };
