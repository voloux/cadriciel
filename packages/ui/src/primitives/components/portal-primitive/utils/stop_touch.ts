/** Keeps an event of React Native from the views around the one that handles it. */
export function stopTouch(event: { readonly stopPropagation: () => void }): void {
  event.stopPropagation();
}
