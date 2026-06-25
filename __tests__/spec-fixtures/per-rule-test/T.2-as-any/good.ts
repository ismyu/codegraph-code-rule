export interface Config { apiKey: string; }
export function parseConfig(raw: unknown): Config {
  if (typeof raw !== 'object' || !raw || !('apiKey' in raw)) throw new Error('invalid');
  return raw as Config;
}
export interface Input { data: string; }
export function process(input: Input): string {
  return input.data;
}
