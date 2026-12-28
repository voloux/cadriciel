import { useCallback, useContext, useEffect, useMemo, useRef } from "react";

import { ElectronAdapterContext, useMvcController } from "@voloux/ui/core";
import { MotionView, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FilePickerPrimitive,
  Icon,
  PressablePrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { FontWeightStyleResolver, PaintStyleResolver } from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { FileUploadController } from "../controllers/file_upload_controller.js";
import { createFileCandidate } from "../utils/create_file_candidate.js";
import { FileUploadRow } from "./FileUploadRow.js";

import type { ReactElement } from "react";

import type { PickedFileInfo } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { FileUploadProps } from "../types/file_upload_props.js";
import type { FileUploadState } from "../types/file_upload_state.js";

export function FileUpload(props: FileUploadProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const formField = useContext(FormFieldContext);
  const electronAdapter = useContext(ElectronAdapterContext);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const rootNodeRef = useRef<unknown>(null);
  const rowNodesRef = useRef<Map<number, unknown>>(new Map());
  useFocusRecovery(rootNodeRef);

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isAtMax = props.maxFiles !== undefined && props.files.length >= props.maxFiles;
  const dropzoneDisabled = isDisabled || isAtMax;
  const canReorder =
    props.reorderable !== false &&
    props.onReorderFiles !== undefined &&
    !isDisabled &&
    config.interaction.dragAndDrop.enabled &&
    props.files.length > 1;
  const dropPreviewStyle = config.interaction.dragAndDrop.dropPreviewStyle;

  const handleFilesAdded = useFormFieldChange(props.onFilesAdded);
  const handleFilesReordered = useFormFieldChange(props.onReorderFiles);
  const handleFileRemoved = useFormFieldChange(props.onRemoveFile);
  useFormFieldValue(props.files);

  const [state, controller] = useMvcController<FileUploadState, FileUploadController>(
    () => new FileUploadController(),
    (instance) => {
      instance.syncOptions({
        files: props.files,
        accept: props.accept,
        maxSizeBytes: props.maxSizeBytes,
        maxFiles: props.maxFiles,
        multiple: props.multiple,
        dropzoneDisabled,
        canReorder,
        electronAdapter,
        onFilesAdded: props.onFilesAdded === undefined ? undefined : handleFilesAdded,
        onFilesRejected: props.onFilesRejected,
        onReorderFiles: props.onReorderFiles === undefined ? undefined : handleFilesReordered,
        onRemoveFile: handleFileRemoved,
        onRetryFile: props.onRetryFile,
      });
    },
  );

  const derivedValidationError = useMemo(
    () =>
      FileUploadController.resolveDerivedValidationError({
        errorMessage: props.errorMessage,
        rejectionMessages: state.rejectionMessages,
        maxFiles: props.maxFiles,
        maxSizeBytes: props.maxSizeBytes,
        files: props.files,
      }),
    [props.errorMessage, state.rejectionMessages, props.maxFiles, props.maxSizeBytes, props.files],
  );

  const helperSummary = useMemo(
    () =>
      FileUploadController.resolveHelperSummary({
        helperText: props.helperText,
        accept: props.accept,
        maxSizeBytes: props.maxSizeBytes,
        maxFiles: props.maxFiles,
      }),
    [props.helperText, props.accept, props.maxSizeBytes, props.maxFiles],
  );

  const { onBrowsePress, onRemoveFile, onRetryFile, ref: forwardedRef } = props;

  const assignRootRef = useCallback(
    (node: unknown): void => {
      rootNodeRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  const handleRemoveWithFeedback = useCallback(
    (fileId: string): void => {
      controller.handleRemove(fileId, tactile.trigger);
    },
    [controller, tactile.trigger],
  );

  const handleRetryWithFeedback = useCallback(
    (fileId: string): void => {
      controller.handleRetry(fileId, tactile.trigger);
    },
    [controller, tactile.trigger],
  );

  const handleFilesSelected = useCallback(
    (pickedFiles: readonly PickedFileInfo[]): void => {
      const candidates = pickedFiles.map((picked) => createFileCandidate(picked));
      controller.handleFilesSelected(candidates, tactile.trigger);
    },
    [controller, tactile.trigger],
  );

  const handleDragStateChange = useCallback(
    (next: boolean): void => {
      controller.setDragOver(next);
    },
    [controller],
  );

  useEffect(() => {
    controller.restorePendingRowFocus(rowNodesRef.current);
  }, [controller, props.files]);

  useEffect(
    () => controller.attachPasteListener(rootNodeRef.current, tactile.trigger),
    [controller, tactile.trigger],
  );

  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  let dropzoneState: SurfaceInteractionState = "rest";
  if (dropzoneDisabled) {
    dropzoneState = "disabled";
  } else if (state.dragOver || state.dropzoneFocused) {
    dropzoneState = "focus";
  }

  let dropzoneTone: "danger" | "brand" | "neutral" = "neutral";
  if (derivedValidationError !== undefined) {
    dropzoneTone = "danger";
  } else if (state.dragOver) {
    dropzoneTone = "brand";
  }

  const shakeAnimation = useShakeOnInvalid(derivedValidationError !== undefined, reducedMotion);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const dropzoneBorderWidth = Math.max(1, config.surface.border.width);
  const { activeTokens: dropzoneTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis: "outline",
    tone: dropzoneTone,
    fill: given.fill,
  });

  let dropzoneBorderColor = schemeTokens.borderStrong;
  if (derivedValidationError !== undefined) {
    dropzoneBorderColor = schemeTokens.ramps.danger.step8;
  } else if (state.dragOver) {
    dropzoneBorderColor = schemeTokens.ramps.brand.step8;
  }

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "File upload"}
      id={props.id}
      ref={assignRootRef}
      role="region"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["2.5"] ?? 10,
        width: "100%",
        fontFamily,
        ...given.outer,
      }}
      testId={props.testId}
    >
      <FilePickerPrimitive
        accept={
          props.accept !== undefined && props.accept.length > 0 ? props.accept.join(",") : undefined
        }
        disabled={dropzoneDisabled}
        multiple={props.multiple !== false}
        onDragStateChange={handleDragStateChange}
        onFilesSelected={handleFilesSelected}
        style={{ width: "100%" }}
        testId={props.testId !== undefined ? `${props.testId}-picker` : undefined}
      >
        {({ openPicker }) => (
          <PressablePrimitive
            ariaDescribedBy={formField?.describedBy}
            ariaErrorMessage={formField?.invalid === true ? formField.errorId : undefined}
            ariaInvalid={formField?.invalid === true ? true : undefined}
            ariaLabel={props.dropzoneLabel ?? "Upload files"}
            ariaRequired={formField?.required === true ? true : undefined}
            disabled={dropzoneDisabled}
            id={formField?.fieldId}
            onBlur={() => {
              controller.setDropzoneFocused(false);
            }}
            onFocus={() => {
              controller.setDropzoneFocused(shouldShowFocusRing());
            }}
            onPress={() => {
              if (dropzoneDisabled) {
                return;
              }
              tactile.trigger("selection");
              openPicker();
              if (onBrowsePress !== undefined) {
                onBrowsePress();
              }
            }}
            style={{
              padding: 0,
              borderWidth: 0,
              backgroundColor: "transparent",
              outline: "none",
              width: "100%",
              cursor: dropzoneDisabled ? "not-allowed" : "pointer",
            }}
            suppressDefaultFocusRing
            testId={props.testId !== undefined ? `${props.testId}-dropzone` : undefined}
            type="button"
          >
            <MotionView
              scale={state.dragOver && !dropzoneDisabled && !reducedMotion ? 1.015 : 1}
              style={{ width: "100%" }}
              tier="micro"
            >
              <SurfaceFrame
                as="span"
                emphasis="outline"
                fill={given.fill}
                focused={state.dropzoneFocused}
                radius={tokens.radii.lg}
                state={dropzoneState}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: tokens.spacing["1.5"] ?? 6,
                  paddingBlock: tokens.spacing["5"] ?? 20,
                  paddingInline: tokens.spacing["4"] ?? 16,
                  borderWidth: dropzoneBorderWidth,
                  borderStyle: "dashed",
                  borderColor: dropzoneBorderColor,
                  backgroundColor: state.dragOver
                    ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
                    : undefined,
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
                  animation: shakeAnimation,
                  boxSizing: "border-box",
                  width: "100%",
                  ...given.paint,
                }}
                tier="recessed"
                tone={dropzoneTone}
              >
                <Icon color={dropzoneTokens.foregroundMuted} name="cloud-arrow-up" size="lg" />
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.sm.fontSize,
                    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                    color: dropzoneTokens.foreground,
                    textAlign: "center",
                  }}
                >
                  {props.dropzoneLabel ?? "Drop files here or click to browse"}
                </TextPrimitive>
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    fontVariantNumeric: "tabular-nums",
                    color: dropzoneTokens.foregroundMuted,
                    textAlign: "center",
                  }}
                >
                  {helperSummary}
                </TextPrimitive>
              </SurfaceFrame>
            </MotionView>
          </PressablePrimitive>
        )}
      </FilePickerPrimitive>

      {derivedValidationError !== undefined ? (
        <Box
          role="alert"
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["2"] ?? 8,
            paddingBlock: tokens.spacing["2"] ?? 8,
            paddingInline: tokens.spacing["2.5"] ?? 10,
            borderRadius: tokens.radii.md,
            backgroundColor: schemeTokens.ramps.danger.step3,
            color: schemeTokens.ramps.danger.step11,
            animation: shakeAnimation,
          }}
          testId={props.testId !== undefined ? `${props.testId}-error` : undefined}
        >
          <Icon color={schemeTokens.ramps.danger.step11} name="exclamation-circle" size="sm" />
          <TextPrimitive
            as="span"
            style={{
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
              color: schemeTokens.ramps.danger.step11,
            }}
          >
            {derivedValidationError}
          </TextPrimitive>
        </Box>
      ) : null}

      {props.files.length > 0 ? (
        <Box
          role="list"
          style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["2"] ?? 8 }}
          testId={props.testId !== undefined ? `${props.testId}-list` : undefined}
        >
          {props.files.map((item, idx) => {
            const isBeingDragged = state.draggedIndex === idx;
            const isMovingSlot =
              state.draggedIndex !== null &&
              state.dropTargetIndex !== null &&
              state.dropTargetIndex !== state.draggedIndex &&
              state.dropTargetIndex !== state.draggedIndex + 1;
            const isDropBefore = isMovingSlot && state.dropTargetIndex === idx;
            const isDropAfter =
              isMovingSlot &&
              idx === props.files.length - 1 &&
              state.dropTargetIndex === props.files.length;
            const showDropLine = isDropBefore && dropPreviewStyle === "line";
            const showDropLineAfter = isDropAfter && dropPreviewStyle === "line";
            const showDropGhost =
              (isDropBefore || isDropAfter) &&
              (dropPreviewStyle === "ghost" || dropPreviewStyle === "slot");

            return (
              <FileUploadRow
                canReorder={canReorder}
                index={idx}
                isBeingDragged={isBeingDragged}
                isDisabled={isDisabled}
                item={item}
                key={item.id}
                onDragCancel={(event) => {
                  controller.handleDragCancel(event);
                }}
                onDragEnd={(event) => {
                  controller.handleDragEnd(event, tactile.trigger);
                }}
                onDragMove={(event) => {
                  controller.handleDragMove(event, {
                    activationDistancePx: config.interaction.dragAndDrop.activationDistancePx,
                    rowNodes: rowNodesRef.current,
                    onTactile: tactile.trigger,
                  });
                }}
                onDragStartAttempt={(event) => {
                  controller.handleDragStartAttempt(idx, event, {
                    longPressDelayMs: config.interaction.gestures.longPressDelayMs,
                    touchLongPressToDrag: config.interaction.dragAndDrop.touchLongPressToDrag,
                    onTactile: tactile.trigger,
                  });
                }}
                onKeyboardReorder={(direction) => {
                  controller.handleKeyboardReorder(idx, item.id, direction, tactile.trigger);
                }}
                onRemoveFile={onRemoveFile !== undefined ? handleRemoveWithFeedback : undefined}
                onRetryFile={onRetryFile !== undefined ? handleRetryWithFeedback : undefined}
                onRowRef={(node) => {
                  if (node !== null) {
                    rowNodesRef.current.set(idx, node);
                  } else {
                    rowNodesRef.current.delete(idx);
                  }
                }}
                reducedMotion={reducedMotion}
                showDropGhost={showDropGhost}
                showDropLine={showDropLine}
                showDropLineAfter={showDropLineAfter}
                testId={props.testId}
              />
            );
          })}
        </Box>
      ) : null}
    </Box>
  );
}
