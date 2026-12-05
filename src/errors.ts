import type { ErrorCode } from './protocol';

/** Error thrown by SDK methods when a call fails or can't reach the Kobello host. */
export class KobelloError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = 'KobelloError';
    this.code = code;
  }
}

/** Type guard for narrowing caught `unknown` errors in try/catch blocks. */
export function isKobelloError(error: unknown): error is KobelloError {
  return error instanceof KobelloError;
}   