import { t } from '#lib/i18n';

/** The server answered with a non-2xx status. */
export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    /** Stable error name from the API (`InvalidCredentialsError`, `ValidationError`…), when it sent one. */
    public readonly code?: string,
    /** First invalid field of a rejected body (`email`, `password`…), when the API sent one. */
    public readonly field?: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

/**
 * A delete refused because the thing is already gone (deleted on another device, or sent twice): what was asked is
 * done. Only when the API names it, so an address that does not exist still fails.
 */
export const alreadyGone = (method: string | undefined, error: ApiRequestError): boolean =>
  method === 'DELETE' && error.status === 404 && error.code !== undefined;

/** The request never completed: no signal, timeout, DNS or TLS failure. Safe to retry later. */
export class NetworkError extends Error {
  constructor(message = t('errors.network')) {
    super(message);
    this.name = 'NetworkError';
  }
}

/**
 * The content of an answer that began well. The signal can still drop halfway, or someone else's page can answer:
 * either way the server's word never arrived, which is not the same as the server refusing.
 */
export async function arrived<T>(content: Promise<T>): Promise<T> {
  try {
    return await content;
  } catch {
    throw new NetworkError();
  }
}
