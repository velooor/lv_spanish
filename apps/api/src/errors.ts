import type { Issue } from '@lvs/domain';

/** An error with an HTTP status; the app turns it into `{ error, issues? }` (docs/API.md). */
export class HttpError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 500 | 503,
    message: string,
    readonly issues?: Issue[],
  ) {
    super(message);
  }
}
