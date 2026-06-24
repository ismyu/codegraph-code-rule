namespace dao { export class Foo { create() {} } }
namespace service { export class Bar { useDao() { return new dao.Foo().create(); } } }
