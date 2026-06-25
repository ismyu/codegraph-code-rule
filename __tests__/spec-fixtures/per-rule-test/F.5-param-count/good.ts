export function sendEmail(options: {
  to: string; from: string; subject: string; body: string;
  isHtml?: boolean; attachments?: any[]; ccList?: string[]; bccList?: string[]
}): void {}
