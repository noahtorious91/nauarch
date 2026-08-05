export function nowIso(): string {
  return new Date().toISOString();
}

// Real byte size, not the prototype's len/50 heuristic (see WU-02 Decisions).
export function sizeKbOf(content: string): number {
  if (content.length === 0) return 0;
  const kb = Buffer.byteLength(content, 'utf8') / 1024;
  return Math.max(0.1, Math.round(kb * 10) / 10);
}
