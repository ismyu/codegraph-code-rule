export class Request {
  url: string = '';
  method: string = 'GET';
  send(): void {}
}
export class Response {
  status: number = 200;
  body: any = null;
}
