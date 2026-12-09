import { BadRequestException, type PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';

/** Validates a request body or query against a schema from `@gym-up/contracts`. */
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const message = result.error.issues
        .map((i) => `${i.path.join('.') || 'body'}: ${i.message}`)
        .join('; ');
      // `field` lets clients show their own translated text instead of Zod's English message.
      const field = result.error.issues[0]?.path.join('.') || undefined;
      throw new BadRequestException({ message, code: 'ValidationError', field });
    }
    return result.data;
  }
}
