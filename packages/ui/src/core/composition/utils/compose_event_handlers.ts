/**
 * Composes a consumer-supplied event handler with an internal library handler. The consumer handler
 * always executes first; when `checkForDefaultPrevented` is enabled (the default) and the consumer
 * calls `event.preventDefault()`, the internal default handler is aborted.
 */
export function composeEventHandlers<TEvent>(
  consumerHandler: ((event: TEvent) => void) | undefined,
  internalHandler: ((event: TEvent) => void) | undefined,
  options?: { readonly checkForDefaultPrevented?: boolean | undefined },
): (event: TEvent) => void {
  const checkPrevented = options?.checkForDefaultPrevented ?? true;
  return (event: TEvent): void => {
    consumerHandler?.(event);
    if (internalHandler === undefined) {
      return;
    }
    if (
      checkPrevented &&
      typeof event === "object" &&
      event !== null &&
      "defaultPrevented" in event &&
      Reflect.get(event, "defaultPrevented") === true
    ) {
      return;
    }
    internalHandler(event);
  };
}
