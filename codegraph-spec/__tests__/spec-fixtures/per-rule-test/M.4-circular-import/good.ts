// 共享类型 + 单独实现
interface ClassB { name: string; }
class ClassA {
  doSomething(): ClassB { return new ClassBImpl(); }
}
class ClassBImpl implements ClassB {
  name: string = 'B';
}
export { ClassA, ClassBImpl };
