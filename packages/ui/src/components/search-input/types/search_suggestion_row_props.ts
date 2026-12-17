export interface SearchSuggestionRowProps {
  readonly query: string;
  readonly index: number;
  readonly isActive: boolean;
  readonly optionId: string;
  readonly testId: string | undefined;
  readonly activeBackground: string;
  readonly foreground: string;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly borderRadius: number;
  readonly paddingInline: number;
  readonly paddingBlock: number;
  readonly gap: number;
  readonly durationScale: number;
  readonly reducedMotion: boolean;
  readonly onActivate: (index: number) => void;
  readonly onSelect: (query: string) => void;
}
