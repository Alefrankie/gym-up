const formats = new Map<string, Intl.NumberFormat>();

/** `toLocaleString` builds a formatter on every call, which is slow; a counting number needs one per frame. */
export function fixedNumber(value: number, locale: string, decimals: number): string {
  const key = `${locale}|${decimals}`;
  let format = formats.get(key);
  if (!format) formats.set(key, (format = new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })));
  return format.format(value);
}
