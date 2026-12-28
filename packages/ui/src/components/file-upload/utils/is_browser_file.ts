/** Whether a value is a `File` of the browser, also one of another window. */
export function isBrowserFile(value: unknown): value is File {
  return Object.prototype.toString.call(value) === "[object File]";
}
