declare module "react-native" {
  import type { ComponentType, ReactNode, Ref } from "react";

  export type AccessibilityRole =
    | "none"
    | "button"
    | "link"
    | "search"
    | "image"
    | "keyboardkey"
    | "text"
    | "adjustable"
    | "imagebutton"
    | "header"
    | "summary"
    | "alert"
    | "checkbox"
    | "combobox"
    | "menu"
    | "menubar"
    | "menuitem"
    | "progressbar"
    | "radio"
    | "radiogroup"
    | "scrollbar"
    | "spinbutton"
    | "switch"
    | "tab"
    | "tablist"
    | "timer"
    | "list"
    | "toolbar";

  export interface AccessibilityState {
    readonly disabled?: boolean | undefined;
    readonly selected?: boolean | undefined;
    readonly checked?: boolean | "mixed" | undefined;
    readonly busy?: boolean | undefined;
    readonly expanded?: boolean | undefined;
  }

  export interface AccessibilityValue {
    readonly min?: number | undefined;
    readonly max?: number | undefined;
    readonly now?: number | undefined;
    readonly text?: string | undefined;
  }

  export interface AccessibilityActionInfo {
    readonly name: string;
    readonly label?: string | undefined;
  }

  export interface AccessibilityActionEvent {
    readonly nativeEvent: { readonly actionName: string };
  }

  export interface Insets {
    readonly top?: number | undefined;
    readonly left?: number | undefined;
    readonly bottom?: number | undefined;
    readonly right?: number | undefined;
  }

  export interface LayoutRectangle {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  }

  export interface LayoutChangeEvent {
    readonly nativeEvent: { readonly layout: LayoutRectangle };
  }

  export interface NativeTouch {
    readonly identifier: string;
    readonly locationX: number;
    readonly locationY: number;
    readonly pageX: number;
    readonly pageY: number;
    readonly timestamp: number;
  }

  export interface GestureResponderEvent {
    readonly nativeEvent: NativeTouch & {
      readonly changedTouches: NativeTouch[];
      readonly touches: NativeTouch[];
    };
    readonly stopPropagation: () => void;
  }

  export interface NativeScrollEvent {
    readonly contentOffset: { readonly x: number; readonly y: number };
    readonly contentSize: { readonly width: number; readonly height: number };
    readonly layoutMeasurement: { readonly width: number; readonly height: number };
  }

  export interface NativeSyntheticEvent<T> {
    readonly nativeEvent: T;
  }

  export type ViewStyle = Record<string, unknown>;

  export type TextStyle = ViewStyle & {
    readonly color?: string | undefined;
    readonly fontFamily?: string | undefined;
    readonly fontSize?: number | undefined;
    readonly fontWeight?: string | undefined;
    readonly lineHeight?: number | undefined;
    readonly letterSpacing?: number | undefined;
    readonly textAlign?: "auto" | "left" | "right" | "center" | "justify" | undefined;
    /** IOS only. Android follows the first letter of the text and starts left without one. */
    readonly writingDirection?: "auto" | "ltr" | "rtl" | undefined;
  };

  export type ImageStyle = ViewStyle & {
    readonly resizeMode?: "cover" | "contain" | "stretch" | "repeat" | "center" | undefined;
  };

  export type StyleProp<T> = T | ReadonlyArray<StyleProp<T>> | null | undefined | false;

  export interface AccessibilityProps {
    readonly accessible?: boolean | undefined;
    readonly accessibilityLabel?: string | undefined;
    /** Android only: the `nativeID` of the views that name this one. */
    readonly accessibilityLabelledBy?: string | string[] | undefined;
    readonly accessibilityHint?: string | undefined;
    readonly accessibilityRole?: AccessibilityRole | undefined;
    readonly accessibilityState?: AccessibilityState | undefined;
    readonly accessibilityValue?: AccessibilityValue | undefined;
    readonly accessibilityLiveRegion?: "none" | "polite" | "assertive" | undefined;
    readonly accessibilityViewIsModal?: boolean | undefined;
    readonly accessibilityElementsHidden?: boolean | undefined;
    readonly accessibilityActions?: readonly AccessibilityActionInfo[] | undefined;
    readonly onAccessibilityAction?: ((event: AccessibilityActionEvent) => void) | undefined;
  }

  export interface ViewProps extends AccessibilityProps {
    readonly ref?: Ref<unknown> | undefined;
    readonly style?: StyleProp<ViewStyle> | undefined;
    readonly testID?: string | undefined;
    readonly nativeID?: string | undefined;
    readonly importantForAccessibility?: "auto" | "yes" | "no" | "no-hide-descendants" | undefined;
    readonly pointerEvents?: "box-none" | "none" | "box-only" | "auto" | undefined;
    readonly collapsable?: boolean | undefined;
    readonly onLayout?: ((event: LayoutChangeEvent) => void) | undefined;
    readonly onStartShouldSetResponder?: ((event: GestureResponderEvent) => boolean) | undefined;
    readonly onMoveShouldSetResponder?: ((event: GestureResponderEvent) => boolean) | undefined;
    readonly onResponderGrant?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onResponderMove?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onResponderRelease?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onResponderTerminate?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onResponderTerminationRequest?:
      | ((event: GestureResponderEvent) => boolean)
      | undefined;
    readonly onTouchStart?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onTouchMove?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onTouchEnd?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onTouchCancel?: ((event: GestureResponderEvent) => void) | undefined;
    readonly children?: ReactNode | undefined;
  }

  export interface TextProps extends AccessibilityProps {
    readonly ref?: Ref<unknown> | undefined;
    readonly style?: StyleProp<TextStyle> | undefined;
    readonly testID?: string | undefined;
    readonly nativeID?: string | undefined;
    readonly importantForAccessibility?: "auto" | "yes" | "no" | "no-hide-descendants" | undefined;
    readonly numberOfLines?: number | undefined;
    readonly ellipsizeMode?: "head" | "middle" | "tail" | "clip" | undefined;
    readonly selectable?: boolean | undefined;
    readonly allowFontScaling?: boolean | undefined;
    readonly maxFontSizeMultiplier?: number | undefined;
    readonly children?: ReactNode | undefined;
  }

  export interface PressableStateCallbackType {
    readonly pressed: boolean;
    readonly hovered?: boolean | undefined;
    readonly focused?: boolean | undefined;
  }

  export interface PressableProps extends AccessibilityProps {
    readonly ref?: Ref<unknown> | undefined;
    readonly disabled?: boolean | undefined;
    readonly hitSlop?: number | Insets | undefined;
    readonly testID?: string | undefined;
    readonly nativeID?: string | undefined;
    readonly pointerEvents?: "box-none" | "none" | "box-only" | "auto" | undefined;
    readonly importantForAccessibility?: "auto" | "yes" | "no" | "no-hide-descendants" | undefined;
    readonly style?:
      | StyleProp<ViewStyle>
      | ((state: PressableStateCallbackType) => StyleProp<ViewStyle>)
      | undefined;
    readonly onLayout?: ((event: LayoutChangeEvent) => void) | undefined;
    readonly onPress?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onPressIn?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onPressOut?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onLongPress?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onFocus?: (() => void) | undefined;
    readonly onBlur?: (() => void) | undefined;
    readonly onHoverIn?: (() => void) | undefined;
    readonly onHoverOut?: (() => void) | undefined;
    readonly onTouchStart?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onTouchMove?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onTouchEnd?: ((event: GestureResponderEvent) => void) | undefined;
    readonly onTouchCancel?: ((event: GestureResponderEvent) => void) | undefined;
    readonly children?: ReactNode | ((state: PressableStateCallbackType) => ReactNode) | undefined;
  }

  export interface TextInputProps extends AccessibilityProps {
    readonly ref?: Ref<unknown> | undefined;
    readonly style?: StyleProp<TextStyle> | undefined;
    readonly value?: string | undefined;
    readonly defaultValue?: string | undefined;
    readonly placeholder?: string | undefined;
    readonly placeholderTextColor?: string | undefined;
    readonly editable?: boolean | undefined;
    readonly multiline?: boolean | undefined;
    readonly numberOfLines?: number | undefined;
    readonly secureTextEntry?: boolean | undefined;
    readonly maxLength?: number | undefined;
    readonly autoFocus?: boolean | undefined;
    readonly keyboardType?: string | undefined;
    readonly returnKeyType?: string | undefined;
    readonly submitBehavior?: "submit" | "blurAndSubmit" | "newline" | undefined;
    readonly autoComplete?: string | undefined;
    readonly textContentType?: string | undefined;
    readonly textAlignVertical?: "auto" | "top" | "bottom" | "center" | undefined;
    readonly underlineColorAndroid?: string | undefined;
    readonly testID?: string | undefined;
    readonly nativeID?: string | undefined;
    readonly onChangeText?: ((text: string) => void) | undefined;
    readonly onKeyPress?:
      | ((event: NativeSyntheticEvent<{ readonly key: string }>) => void)
      | undefined;
    readonly onFocus?: (() => void) | undefined;
    readonly onBlur?: (() => void) | undefined;
    readonly onSubmitEditing?: (() => void) | undefined;
    readonly children?: ReactNode | undefined;
    readonly selection?: { readonly start: number; readonly end?: number | undefined } | undefined;
    readonly onSelectionChange?:
      | ((
          event: NativeSyntheticEvent<{
            readonly selection: { readonly start: number; readonly end: number };
          }>,
        ) => void)
      | undefined;
    readonly autoCorrect?: boolean | undefined;
    readonly spellCheck?: boolean | undefined;
    readonly autoCapitalize?: "none" | "sentences" | "words" | "characters" | undefined;
    readonly scrollEnabled?: boolean | undefined;
  }

  export interface ScrollViewProps extends ViewProps {
    readonly horizontal?: boolean | undefined;
    readonly alwaysBounceHorizontal?: boolean | undefined;
    readonly alwaysBounceVertical?: boolean | undefined;
    readonly showsHorizontalScrollIndicator?: boolean | undefined;
    readonly showsVerticalScrollIndicator?: boolean | undefined;
    readonly contentContainerStyle?: StyleProp<ViewStyle> | undefined;
    readonly scrollEnabled?: boolean | undefined;
    readonly scrollEventThrottle?: number | undefined;
    readonly keyboardShouldPersistTaps?: boolean | "always" | "never" | "handled" | undefined;
    readonly nestedScrollEnabled?: boolean | undefined;
    readonly stickyHeaderIndices?: readonly number[] | undefined;
    readonly onContentSizeChange?: ((w: number, h: number) => void) | undefined;
    readonly onScroll?: ((event: NativeSyntheticEvent<NativeScrollEvent>) => void) | undefined;
  }

  export interface ModalProps {
    readonly visible?: boolean | undefined;
    readonly transparent?: boolean | undefined;
    readonly animationType?: "none" | "slide" | "fade" | undefined;
    readonly statusBarTranslucent?: boolean | undefined;
    readonly onRequestClose?: (() => void) | undefined;
    readonly children?: ReactNode | undefined;
  }

  export interface ImageProps extends AccessibilityProps {
    readonly source: { readonly uri: string } | number;
    readonly style?: StyleProp<ImageStyle> | undefined;
    readonly resizeMode?: "cover" | "contain" | "stretch" | "repeat" | "center" | undefined;
    readonly blurRadius?: number | undefined;
    readonly testID?: string | undefined;
    readonly nativeID?: string | undefined;
    readonly importantForAccessibility?: "auto" | "yes" | "no" | "no-hide-descendants" | undefined;
    readonly onLoad?:
      | ((event: {
          readonly nativeEvent: {
            readonly source?: { readonly width: number; readonly height: number } | undefined;
          };
        }) => void)
      | undefined;
    readonly onError?: (() => void) | undefined;
  }

  export const View: ComponentType<ViewProps>;
  export const SafeAreaView: ComponentType<ViewProps>;
  export const Text: ComponentType<TextProps>;
  export const Pressable: ComponentType<PressableProps>;
  export const TextInput: ComponentType<TextInputProps>;
  export const ScrollView: ComponentType<ScrollViewProps>;
  export const Modal: ComponentType<ModalProps>;
  export const Image: ComponentType<ImageProps> & {
    readonly getSize: (
      uri: string,
      success: (width: number, height: number) => void,
      failure?: (error: unknown) => void,
    ) => void;
  };

  export const StyleSheet: {
    readonly create: <T extends Record<string, ViewStyle | TextStyle | ImageStyle>>(styles: T) => T;
    readonly flatten: <T>(style: StyleProp<T>) => T;
    readonly hairlineWidth: number;
  };

  export const Platform: {
    readonly OS: "ios" | "android" | "web" | "windows" | "macos";
    readonly select: <T>(specifics: {
      readonly ios?: T | undefined;
      readonly android?: T | undefined;
      readonly native?: T | undefined;
      readonly default?: T | undefined;
    }) => T | undefined;
  };

  export interface EmitterSubscription {
    readonly remove: () => void;
  }

  export const AccessibilityInfo: {
    readonly isReduceMotionEnabled: () => Promise<boolean>;
    readonly isReduceTransparencyEnabled?: (() => Promise<boolean>) | undefined;
    readonly announceForAccessibility: (announcement: string) => void;
    readonly announceForAccessibilityWithOptions: (
      announcement: string,
      options: { readonly queue?: boolean | undefined },
    ) => void;
    readonly addEventListener: (
      eventName: "reduceMotionChanged" | "reduceTransparencyChanged",
      handler: (enabled: boolean) => void,
    ) => EmitterSubscription;
  };

  export const Appearance: {
    readonly getColorScheme: () => "light" | "dark" | null | undefined;
    readonly addChangeListener: (
      listener: (preferences: {
        readonly colorScheme: "light" | "dark" | null | undefined;
      }) => void,
    ) => EmitterSubscription;
  };

  export interface ScaledSize {
    readonly width: number;
    readonly height: number;
    readonly scale: number;
    readonly fontScale: number;
  }

  export const Dimensions: {
    readonly get: (dim: "window" | "screen") => ScaledSize;
    readonly addEventListener: (
      type: "change",
      handler: (dims: { readonly window: ScaledSize; readonly screen: ScaledSize }) => void,
    ) => EmitterSubscription;
  };

  export function useWindowDimensions(): ScaledSize;

  export const Keyboard: {
    readonly addListener: (
      eventName: "keyboardDidShow" | "keyboardDidHide" | "keyboardWillShow" | "keyboardWillHide",
      callback: (event: { readonly endCoordinates: { readonly height: number } }) => void,
    ) => EmitterSubscription;
    readonly dismiss: () => void;
  };

  export const Linking: {
    readonly openURL: (url: string) => Promise<void>;
    readonly canOpenURL: (url: string) => Promise<boolean>;
  };

  export const Vibration: {
    readonly vibrate: (pattern?: number | readonly number[]) => void;
    readonly cancel: () => void;
  };

  export interface CompositeAnimation {
    readonly start: (callback?: (result: { readonly finished: boolean }) => void) => void;
    readonly stop: () => void;
    readonly reset: () => void;
  }

  export type EasingFunction = (value: number) => number;

  export interface EasingStatic {
    readonly linear: EasingFunction;
    readonly ease: EasingFunction;
    readonly quad: EasingFunction;
    readonly cubic: EasingFunction;
    readonly bezier: (x1: number, y1: number, x2: number, y2: number) => EasingFunction;
    readonly in: (easing: EasingFunction) => EasingFunction;
    readonly out: (easing: EasingFunction) => EasingFunction;
    readonly inOut: (easing: EasingFunction) => EasingFunction;
  }

  export const Easing: EasingStatic;

  export interface AnimatedSpringConfig {
    readonly toValue: number;
    readonly stiffness?: number | undefined;
    readonly damping?: number | undefined;
    readonly mass?: number | undefined;
    readonly useNativeDriver: boolean;
    readonly velocity?: number | undefined;
    readonly overshootClamping?: boolean | undefined;
    readonly restDisplacementThreshold?: number | undefined;
    readonly restSpeedThreshold?: number | undefined;
  }

  export interface AnimatedTimingConfig {
    readonly toValue: number;
    readonly duration?: number | undefined;
    readonly easing?: EasingFunction | undefined;
    readonly delay?: number | undefined;
    readonly useNativeDriver: boolean;
  }

  export interface AnimatedInterpolationConfig {
    readonly inputRange: readonly number[];
    readonly outputRange: readonly number[] | readonly string[];
    readonly extrapolate?: "extend" | "clamp" | "identity" | undefined;
  }

  export class AnimatedValue {
    constructor(value: number);
    setValue(value: number): void;
    stopAnimation(callback?: (value: number) => void): void;
    interpolate(config: AnimatedInterpolationConfig): unknown;
  }

  export const Animated: {
    readonly Value: typeof AnimatedValue;
    readonly View: ComponentType<ViewProps>;
    readonly spring: (value: AnimatedValue, config: AnimatedSpringConfig) => CompositeAnimation;
    readonly timing: (value: AnimatedValue, config: AnimatedTimingConfig) => CompositeAnimation;
    readonly parallel: (
      animations: readonly CompositeAnimation[],
      config?: { readonly stopTogether?: boolean | undefined },
    ) => CompositeAnimation;
    readonly sequence: (animations: readonly CompositeAnimation[]) => CompositeAnimation;
    readonly loop: (
      animation: CompositeAnimation,
      config?: {
        readonly iterations?: number | undefined;
        readonly resetBeforeIteration?: boolean | undefined;
      },
    ) => CompositeAnimation;
    readonly Easing: EasingStatic;
  };

  export const BackHandler: {
    readonly addEventListener: (
      eventName: "hardwareBackPress",
      handler: () => boolean | null | undefined,
    ) => EmitterSubscription;
    readonly exitApp: () => void;
  };

  export const I18nManager: {
    readonly isRTL: boolean;
    readonly allowRTL: (allowRTL: boolean) => void;
    readonly forceRTL: (forceRTL: boolean) => void;
  };

  export const StatusBar: { readonly currentHeight?: number | undefined };
}
