export class HttpRequest {
  url: string = '';
  method: string = 'GET';
  send(): void {}
}
export class HttpResponse {
  status: number = 200;
  body: any = null;
}
