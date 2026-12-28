import { BaseController, BrowserNodeGuard } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { FormFieldValidationModel } from "../models/form_field_validation_model.js";
import { readNativeValidity } from "../utils/read_native_validity.js";
import { runFormFieldValidation } from "../utils/run_form_field_validation.js";

import type { FormFieldCheck } from "../types/form_field_check.js";
import type { FormFieldValidationOptions } from "../types/form_field_validation_options.js";
import type { FormFieldValidationState } from "../types/form_field_validation_state.js";

/**
 * Decides when a field is checked, and keeps what came out.
 *
 * The app can still change or refuse what a visitor enters. So a change is not checked when it is
 * reported, but when it has been drawn: `registerValue` and `settle` run after every commit.
 */
export class FormFieldValidationController extends BaseController<
  FormFieldValidationState,
  FormFieldValidationModel
> {
  /** A press on the label or on a button of the field often gives the focus back within this time. */
  static readonly #PRESS_MS = 300;

  readonly #timers = new Map<"change" | "leave" | "press", ReturnType<typeof setTimeout>>();
  #options: FormFieldValidationOptions;
  #controlValue: unknown = undefined;
  #hasControlValue = false;
  #nativeSource: unknown = undefined;
  /** The control tells which value it shows, so there is no need to rely on its reports. */
  #isConnected = false;
  #isUnfinished = false;
  /** Something was entered without the focus, and the visitor is still at it. */
  #hasOpenEntry = false;
  #hasFocus = false;
  #isPressed = false;
  /** Set while a mouse button or a finger is down on the field. */
  #stopReleaseWatch: (() => void) | null = null;
  /** The next value comes from the visitor, not from the app. */
  #isChangeOpen = false;
  #isLeaveReported = false;
  #running: FormFieldCheck | null = null;
  #lastCheck: FormFieldCheck | null = null;

  constructor(options: FormFieldValidationOptions, model = new FormFieldValidationModel()) {
    super(model);
    this.#options = options;
  }

  syncOptions(options: FormFieldValidationOptions): void {
    this.#options = options;
  }

  /** The control shows this value now. It is unfinished while the visitor is still entering it. */
  registerValue(value: unknown, isUnfinished = false): void {
    const isNowFinished = this.#isUnfinished && !isUnfinished;
    this.#isConnected = true;
    this.#isUnfinished = isUnfinished;
    this.#keepControlValue(value);
    if (isUnfinished) {
      this.#cancelLeave();
    }
    this.settle();
    if (isNowFinished && this.#hasOpenEntry) {
      this.#scheduleLeave();
    }
  }

  /** Call after every commit that may have brought another value or other checks. */
  settle(): void {
    const { mode, schema, validate } = this.#options;
    const isOtherValue = this.model.acceptValue(this.#readValue());
    const isChangeOfVisitor = isOtherValue && this.#isChangeOpen;
    if (isOtherValue) {
      this.#isChangeOpen = false;
    }

    if (mode === "eager") {
      const hasOtherChecks =
        this.#lastCheck?.schema !== schema || this.#lastCheck?.validate !== validate;
      if (isOtherValue || hasOtherChecks) {
        this.#check();
      }
      return;
    }

    if (!isOtherValue) {
      return;
    }
    // Without the focus there is no blur to wait for: React Native only gives it to text inputs,
    // and Safari does not give it to a button that is clicked.
    if (isChangeOfVisitor && this.#isConnected && !this.#hasFocus) {
      // The buttons of a stepper change the value before the focus gets there with the same press.
      if (this.#isUnfinished || this.#stopReleaseWatch !== null) {
        this.#hasOpenEntry = true;
      } else {
        this.#cancelLeave();
        this.#hasOpenEntry = false;
        this.model.markTouched();
      }
    }
    if (this.model.getState().error !== undefined || (isChangeOfVisitor && this.#checksChanges())) {
      this.#check();
    } else {
      // The app itself changed the value, for example after the form was sent.
      this.#running = null;
    }
  }

  /** The visitor changed the value. */
  notifyChange(value?: unknown, nativeSource?: unknown): void {
    this.#cancel("change");
    this.#isChangeOpen = true;
    this.#nativeSource = nativeSource;
    this.model.markChanged();
    if (this.#isConnected) {
      return;
    }
    if (value !== undefined) {
      this.#keepControlValue(value);
    }
    if (this.#isValueKnown()) {
      this.settle();
    } else if (this.#checksChanges()) {
      this.#check();
    }
  }

  /** The control lost the focus, but another part of it may be about to get it. */
  notifyBlur(value?: unknown, nativeSource?: unknown): void {
    if (nativeSource !== undefined) {
      this.#nativeSource = nativeSource;
    }
    if (value !== undefined && !this.#isConnected) {
      this.#keepControlValue(value);
    }
    this.#isLeaveReported = true;
    this.#scheduleLeave();
  }

  notifySubmit(value?: unknown): void {
    if (value !== undefined) {
      this.#keepControlValue(value);
    }
    this.#endEntry();
    this.model.markSubmitted();
    this.model.acceptValue(this.#readValue());
    this.#check();
  }

  /** An element of the field got the focus. */
  handleFocus(): void {
    this.#hasFocus = true;
    this.#hasOpenEntry = false;
    this.#cancelLeave();
  }

  /** The mouse is pressed on the field. Call it before the focus moves. */
  handlePress(): void {
    this.#isPressed = true;
    this.#schedule("press", () => {
      this.#isPressed = false;
    });
  }

  /** An element of the field lost the focus. */
  handleBlur(event: { readonly currentTarget?: unknown; readonly relatedTarget?: unknown }): void {
    const { currentTarget, relatedTarget } = event;
    if (!BrowserNodeGuard.isNode(relatedTarget)) {
      if (this.#isPressed) {
        this.#hasFocus = false;
        this.#scheduleLeave(FormFieldValidationController.#PRESS_MS);
      } else {
        this.#leave();
      }
      return;
    }
    if (BrowserNodeGuard.isNode(currentTarget) && currentTarget.contains(relatedTarget)) {
      this.#cancelLeave();
      return;
    }
    // A part of the control may be drawn elsewhere in the page, such as a sheet with its options.
    this.#scheduleLeave();
  }

  /**
   * Follows the presses on the field, checks it together with the form around it, and starts over
   * when that is reset. Returns a function that stops all of this.
   */
  watchField(node: unknown): () => void {
    if (!BrowserNodeGuard.isElement(node)) {
      return (): void => undefined;
    }
    const form = node.closest("form");
    form?.addEventListener("submit", this.#handleSubmit);
    form?.addEventListener("reset", this.#handleReset);
    node.addEventListener("pointerdown", this.#handleHold, true);
    return (): void => {
      node.removeEventListener("pointerdown", this.#handleHold, true);
      form?.removeEventListener("submit", this.#handleSubmit);
      form?.removeEventListener("reset", this.#handleReset);
    };
  }

  protected override onUnmount(): void {
    for (const timer of this.#timers.values()) {
      clearTimeout(timer);
    }
    this.#timers.clear();
    this.#stopReleaseWatch?.();
    this.#stopReleaseWatch = null;
    // A result that arrives after the field is gone no longer matters.
    this.#running = null;
    this.#lastCheck = null;
  }

  readonly #handleHold = (event: Event): void => {
    this.#stopReleaseWatch?.();
    this.#stopReleaseWatch = DomInteractionController.watchPointerRelease(
      undefined,
      () => {
        this.#stopReleaseWatch = null;
        // A finger brings the focus only now, if at all.
        if (this.#hasOpenEntry && !this.#isUnfinished) {
          this.#scheduleLeave(FormFieldValidationController.#PRESS_MS);
        }
      },
      event.currentTarget,
    );
  };

  readonly #handleSubmit = (): void => {
    this.notifySubmit();
  };

  readonly #handleReset = (): void => {
    this.#endEntry();
    this.#running = null;
    this.model.startOver();
  };

  #keepControlValue(value: unknown): void {
    this.#controlValue = value;
    this.#hasControlValue = true;
  }

  #readValue(): unknown {
    return this.#options.value !== undefined ? this.#options.value : this.#controlValue;
  }

  #isValueKnown(): boolean {
    return this.#options.value !== undefined || this.#hasControlValue;
  }

  #checksBlur(): boolean {
    const { mode } = this.#options;
    return (
      (mode !== "onSubmit" && mode !== "onSubmitThenChange") || this.model.getState().submitted
    );
  }

  #checksChanges(): boolean {
    const { mode } = this.#options;
    const { hasShownError, touched } = this.model.getState();
    return (
      mode === "onChange" || mode === "eager" || hasShownError || (touched && this.#checksBlur())
    );
  }

  #schedule(name: "change" | "leave" | "press", run: () => void, delayMs = 0): void {
    this.#cancel(name);
    const timer = setTimeout(() => {
      this.#timers.delete(name);
      run();
    }, delayMs);
    this.#timers.set(name, timer);
  }

  #cancel(name: "change" | "leave" | "press"): void {
    clearTimeout(this.#timers.get(name));
    this.#timers.delete(name);
  }

  #scheduleLeave(delayMs = 0): void {
    this.#schedule(
      "leave",
      () => {
        this.#leave();
      },
      delayMs,
    );
  }

  #cancelLeave(): void {
    this.#cancel("leave");
    this.#isLeaveReported = false;
  }

  /** From here on, only the app changes the value, until the visitor does it again. */
  #endEntry(): void {
    this.#cancelLeave();
    this.#cancel("change");
    this.#hasOpenEntry = false;
    this.#isChangeOpen = false;
  }

  #leave(): void {
    const isCheckable = this.#isLeaveReported || this.#isValueKnown();
    this.#endEntry();
    this.#hasFocus = false;
    this.model.markTouched();
    // What the control or the app does on a blur, such as removing spaces, still belongs to it.
    this.#isChangeOpen = true;
    this.#schedule("change", () => {
      this.#isChangeOpen = false;
    });
    if (isCheckable && this.#checksBlur()) {
      this.model.acceptValue(this.#readValue());
      this.#check();
    }
  }

  #check(): void {
    const { schema, validate } = this.#options;
    const { value } = this.model.getState();
    const { flags, message: nativeMessage } = readNativeValidity(this.#nativeSource);
    const running = this.#running;
    if (
      running !== null &&
      running.schema === schema &&
      running.validate === validate &&
      running.nativeMessage === nativeMessage &&
      Object.is(running.value, value)
    ) {
      return;
    }

    const check: FormFieldCheck = { nativeMessage, schema, validate, value };
    this.#running = check;
    this.#lastCheck = check;
    const run = async (): Promise<void> => {
      try {
        const error = await runFormFieldValidation({
          value,
          schema,
          validate,
          nativeValidationMessage: nativeMessage,
        });
        if (this.#running === check) {
          this.model.applyResult(error, flags);
        }
      } finally {
        if (this.#running === check) {
          this.#running = null;
        }
      }
    };
    void run();
  }
}
