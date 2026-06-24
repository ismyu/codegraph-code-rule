export function handle(req: any, res: any) {
  authenticate(req, res, () => {
    validateRequest(req, res, () => {
      rateLimit(req, res, () => {
        handler(req, res);
      });
    });
  });
}
function authenticate(req: any, res: any, next: () => void) { next(); }
function validateRequest(req: any, res: any, next: () => void) { next(); }
function rateLimit(req: any, res: any, next: () => void) { next(); }
function handler(req: any, res: any) {}
