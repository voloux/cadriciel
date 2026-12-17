/** Interpolates `{key}` placeholders in a localized message template with runtime parameters. */
export function formatMessage(
  template: string,
  params?: Readonly<Record<string, string | number>>,
): string {
  if (params === undefined) {
    return template;
  }
  return template.replaceAll(/\{(\w+)\}/gu, (match, key: string) => {
    const value = params[key];
    return value === undefined ? match : String(value);
  });
}
