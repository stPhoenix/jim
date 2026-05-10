export const noticeCalls: Array<[string, number | undefined]> = [];

export class Notice {
  constructor(message: string, timeout?: number) {
    noticeCalls.push([message, timeout]);
  }
}

export function resetNoticeCalls(): void {
  noticeCalls.length = 0;
}
