export function readingPosition(param: string | null, length: number): number {
  if (!param || !/^[1-9]\d*$/.test(param) || Number(param) > length) return 0;
  return Number(param) - 1;
}
