/**
 * Host-provided clipboard access. React Native has no built-in clipboard module, so native apps
 * supply one (for example `expo-clipboard`'s `setStringAsync` or
 * `@react-native-clipboard/clipboard`'s `setString`) through `ClipboardAdapterContext`.
 */
export interface ClipboardAdapter {
  readonly writeText: (text: string) => unknown;
}
