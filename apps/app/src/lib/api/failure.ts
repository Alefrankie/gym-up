import { apiErrorSchema } from '@gym-up/contracts';
import { ApiRequestError } from './errors';
import { apiMessage } from './messages';
import { rejectToken } from './token';

/** Error for an answer that was not OK, with its text in the app's language. A 401 to `token` ends the session. */
export async function failure(res: Response, token: string | null): Promise<ApiRequestError> {
  let message = res.statusText;
  let code: string | undefined;
  let field: string | undefined;
  try {
    const parsed = apiErrorSchema.safeParse(await res.json());
    if (parsed.success) ({ message, code, field } = parsed.data);
  } catch {
    /* non-JSON error body */
  }
  // A wrong password is also a 401, but it says nothing about the stored session.
  if (res.status === 401 && code !== 'InvalidCredentialsError') rejectToken(token);
  return new ApiRequestError(res.status, apiMessage(res.status, message, code), code, field);
}
