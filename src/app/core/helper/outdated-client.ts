import { HttpErrorResponse } from '@angular/common/http';

/** The status half of the too-old-client error (hub ADR-0037 §7). */
export const OUTDATED_CLIENT_STATUS = 426;
/** The code half — see {@link isOutdatedClientError} for why both are needed. */
export const OUTDATED_CLIENT_CODE = 'CLIENT_OUTDATED';

/**
 * `true` only for the API's too-old-client error (hub ADR-0037 §7, T294):
 * HTTP 426 **and** the code `CLIENT_OUTDATED`. Both, because a bare 426 can
 * come from a proxy that wants a protocol upgrade, and reloading would not
 * fix that one.
 *
 * `wedding-api` T227 owns the sending half and must match this. Its
 * `AllExceptionsFilter` nests an `HttpException`'s own response under
 * `message`, so the body on the wire is
 * `{ statusCode: 426, timestamp, path, message: { code: 'CLIENT_OUTDATED' } }`.
 */
export function isOutdatedClientError(error: unknown): boolean {
  if (!(error instanceof HttpErrorResponse) || error.status !== OUTDATED_CLIENT_STATUS) {
    return false;
  }
  const body = error.error as { message?: { code?: unknown } | string } | null;
  const message = body?.message;
  return typeof message === 'object' && message?.code === OUTDATED_CLIENT_CODE;
}
