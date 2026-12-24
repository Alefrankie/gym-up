import { type ExecutionContext, createParamDecorator } from '@nestjs/common';
import { safeTimeZone } from '@/lib/shared/calendar-day';

/** Sent by the app with every request (DR-0046). It is used for the answer and never stored or logged. */
export const TIME_ZONE_HEADER = 'x-time-zone';

/** Handler parameter: the person's time zone; UTC for app versions that do not send it. */
export const TimeZone = createParamDecorator((_data: unknown, ctx: ExecutionContext): string => {
  const value = ctx.switchToHttp().getRequest<{ headers: Record<string, string | string[] | undefined> }>().headers[TIME_ZONE_HEADER];
  return safeTimeZone(Array.isArray(value) ? value[0] : value);
});
