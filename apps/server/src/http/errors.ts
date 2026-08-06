import type { output, ZodType } from 'zod';

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly statusCode: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const agentNotFound = (id: string) => new ApiError('NOT_FOUND', 404, `agent ${id} not found`);

/** zod-parse request input; failures become the typed 400 envelope. */
export function parse<S extends ZodType>(schema: S, data: unknown): output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new ApiError('VALIDATION', 400, 'invalid request', result.error.issues);
  }
  return result.data;
}
