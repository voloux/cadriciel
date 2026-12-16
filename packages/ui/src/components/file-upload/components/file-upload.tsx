import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { MotionView, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FilePickerPrimitive,
  Icon,
  MediaPrimitive,
  PressablePrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { useStaggerDelay } from "../../../hooks/use-stagger-delay.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { formatFileSize } from "../utils/format-file-size.js";
import { validateFileCandidates } from "../utils/validate-file-candidates.js";

import type { ReactElement } from "react";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { FileUploadCandidate } from "../types/file-upload-candidate.js";
import type { FileUploadItem } from "../types/file-upload-item.js";
import type { FileUploadProps } from "../types/file-upload-props.js";
import type { FileUploadStatus } from "../types/file-upload-status.js";

function resolveStatusLabel(status: FileUploadStatus): string {
  if (status === "uploading") {
    return "Uploading";
  }
  if (status === "complete") {
    return "Complete";
  }
  if (status === "error") {
    return "Failed";
  }
  return "Pending";
}

function resolveBarColor(
  isError: boolean,
  isComplete: boolean,
  dangerColor: string,
  successColor: string,
  brandColor: string,
): string {
  if (isError) {
    return dangerColor;
  }
  if (isComplete) {
    return successColor;
  }
  return brandColor;
}

function resolveProgressValue(item: FileUploadItem): number {
  if (item.progress !== undefined) {
    return Math.max(0, Math.min(100, Math.round(item.progress)));
  }
  if (item.status === "complete") {
    return 100;
  }
  return 0;
}

interface MeasurableRowNode {
  readonly getBoundingClientRect: () => { readonly top: number; readonly height: number };
}

function isMeasurableRowNode(value: unknown): value is MeasurableRowNode {
  return (
    typeof value === "object" &&
    value !== null &&
    "getBoundingClientRect" in value &&
    typeof value.getBoundingClientRect === "function"
  );
}

interface EventTargetLike {
  readonly addEventListener: (type: string, listener: (event: unknown) => void) => void;
  readonly removeEventListener: (type: string, listener: (event: unknown) => void) => void;
}

function isEventTargetLike(value: unknown): value is EventTargetLike {
  return (
    typeof value === "object" &&
    value !== null &&
    "addEventListener" in value &&
    typeof value.addEventListener === "function" &&
    "removeEventListener" in value &&
    typeof value.removeEventListener === "function"
  );
}

function extractPastedFileCandidates(event: unknown): readonly FileUploadCandidate[] {
  if (typeof event !== "object" || event === null || !("clipboardData" in event)) {
    return [];
  }
  const clipboard = event.clipboardData;
  if (typeof clipboard !== "object" || clipboard === null || !("files" in clipboard)) {
    return [];
  }
  const fileList = clipboard.files;
  if (typeof fileList !== "object" || fileList === null || !("length" in fileList)) {
    return [];
  }
  const length = typeof fileList.length === "number" ? fileList.length : 0;
  const candidates: FileUploadCandidate[] = [];
  for (let i = 0; i < length; i += 1) {
    const entry: unknown = Reflect.get(fileList, i);
    if (
      typeof entry === "object" &&
      entry !== null &&
      "name" in entry &&
      typeof entry.name === "string" &&
      "size" in entry &&
      typeof entry.size === "number"
    ) {
      const type = "type" in entry && typeof entry.type === "string" ? entry.type : "";
      candidates.push({ name: entry.name, size: entry.size, type });
    }
  }
  return candidates;
}

function reorderFileItems(
  files: readonly FileUploadItem[],
  fromIndex: number,
  toIndex: number,
): readonly FileUploadItem[] {
  if (
    fromIndex < 0 ||
    fromIndex >= files.length ||
    toIndex < 0 ||
    toIndex >= files.length ||
    fromIndex === toIndex
  ) {
    return files;
  }
  const next = [...files];
  const [moved] = next.splice(fromIndex, 1);
  if (moved === undefined) {
    return files;
  }
  next.splice(toIndex, 0, moved);
  return next;
}

interface FileUploadRowProps {
  readonly item: FileUploadItem;
  readonly index: number;
  readonly isDisabled: boolean;
  readonly canReorder: boolean;
  readonly isBeingDragged: boolean;
  readonly showDropLine: boolean;
  readonly showDropLineAfter: boolean;
  readonly showDropGhost: boolean;
  readonly testId: string | undefined;
  readonly reducedMotion: boolean;
  readonly onRetryFile: ((id: string) => void) | undefined;
  readonly onRemoveFile: ((id: string) => void) | undefined;
  readonly onRowRef: (node: unknown) => void;
  readonly onDragStartAttempt: (event: {
    readonly pointerId?: number | undefined;
    readonly clientX: number;
    readonly clientY: number;
    readonly currentTarget?: unknown;
  }) => void;
  readonly onDragMove: (event: {
    readonly pointerId?: number | undefined;
    readonly clientX: number;
    readonly clientY: number;
    readonly currentTarget?: unknown;
  }) => void;
  readonly onDragEnd: (event: {
    readonly pointerId?: number | undefined;
    readonly currentTarget?: unknown;
  }) => void;
  readonly onDragCancel: (event: {
    readonly pointerId?: number | undefined;
    readonly currentTarget?: unknown;
  }) => void;
  readonly onKeyboardReorder: (direction: -1 | 1) => void;
}

function FileUploadRow(rowProps: FileUploadRowProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const {
    item,
    index,
    isDisabled,
    canReorder,
    isBeingDragged,
    showDropLine,
    showDropLineAfter,
    showDropGhost,
    testId,
    reducedMotion,
    onRetryFile,
    onRemoveFile,
    onRowRef,
    onDragStartAttempt,
    onDragMove,
    onDragEnd,
    onDragCancel,
    onKeyboardReorder,
  } = rowProps;
  const isRtl = config.layout.direction === "rtl";
  const mediumWeight = resolveFontWeight(config.typography.weights.medium);
  let dropLineShadow: string | undefined;
  if (showDropLine) {
    dropLineShadow = `0 -2px 0 0 ${schemeTokens.ramps.brand.step9}`;
  } else if (showDropLineAfter) {
    dropLineShadow = `0 2px 0 0 ${schemeTokens.ramps.brand.step9}`;
  }

  const staggerDelay = useStaggerDelay(index, {
    stepMs: 40,
    maxMs: 240,
    durationScale: config.motion.durationScale,
    reducedMotion,
  });

  const progress = resolveProgressValue(item);
  const isError = item.status === "error";
  const isComplete = item.status === "complete";
  const isImage = (item.type ?? "").toLowerCase().startsWith("image/");
  const imagePreviewUrl =
    isImage && item.previewUrl !== undefined && item.previewUrl.length > 0
      ? item.previewUrl
      : undefined;
  const barColor = resolveBarColor(
    isError,
    isComplete,
    schemeTokens.ramps.danger.step9,
    schemeTokens.ramps.success.step9,
    schemeTokens.ramps.brand.step9,
  );

  return (
    <Box
      onKeyDown={(event) => {
        if (!canReorder || !event.altKey) {
          return;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          onKeyboardReorder(-1);
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          onKeyboardReorder(1);
        }
      }}
      onLostPointerCapture={onDragEnd}
      onPointerCancel={onDragCancel}
      onPointerDown={onDragStartAttempt}
      onPointerMove={onDragMove}
      onPointerUp={onDragEnd}
      ref={onRowRef}
      role="listitem"
      style={{
        opacity: isBeingDragged ? 0.45 : 1,
        cursor: canReorder ? "grab" : undefined,
        boxShadow: dropLineShadow,
        borderRadius: showDropGhost ? tokens.radii.md : undefined,
        backgroundColor: showDropGhost ? schemeTokens.ramps.brand.step3 : undefined,
      }}
      tabIndex={canReorder ? 0 : undefined}
    >
      <SurfaceFrame
        emphasis="outline"
        radius={tokens.radii.md}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: tokens.spacing["1.5"] ?? 6,
          paddingBlock: tokens.spacing["2"] ?? 8,
          paddingInline: tokens.spacing["2.5"] ?? 10,
          animation: reducedMotion
            ? undefined
            : "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both",
          animationDelay: staggerDelay,
        }}
        tier="raised"
        tone={isError ? "danger" : "neutral"}
      >
        <Box
          style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["1.5"] ?? 6 }}
          testId={testId !== undefined ? `${testId}-file-${item.id}` : undefined}
        >
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: tokens.spacing["2"] ?? 8,
            }}
          >
            <Box
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["2.5"] ?? 10,
                minWidth: 0,
                flex: 1,
              }}
            >
              {imagePreviewUrl !== undefined ? (
                <MediaPrimitive
                  alt={item.name}
                  height={40}
                  objectFit="cover"
                  src={imagePreviewUrl}
                  style={{ borderRadius: tokens.radii.sm, flexShrink: 0 }}
                  testId={testId !== undefined ? `${testId}-preview-${item.id}` : undefined}
                  width={40}
                />
              ) : (
                <Box
                  ariaHidden
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 40,
                    height: 40,
                    borderRadius: tokens.radii.sm,
                    backgroundColor: schemeTokens.ramps.neutral.step3,
                    flexShrink: 0,
                  }}
                  testId={testId !== undefined ? `${testId}-icon-${item.id}` : undefined}
                >
                  <Icon
                    color={schemeTokens.foregroundMuted}
                    name={isImage ? "image" : "file-earmark"}
                    size={18}
                  />
                </Box>
              )}

              <Box
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: tokens.spacing["0.5"] ?? 2,
                  minWidth: 0,
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.sm.fontSize,
                    fontWeight: mediumWeight,
                    color: schemeTokens.foreground,
                  }}
                >
                  {item.name}
                </TextPrimitive>
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    fontVariantNumeric: "tabular-nums",
                    color: isError
                      ? schemeTokens.ramps.danger.step11
                      : schemeTokens.foregroundMuted,
                  }}
                >
                  {item.errorMessage !== undefined
                    ? `${formatFileSize(item.size)} · ${item.errorMessage}`
                    : `${formatFileSize(item.size)} · ${resolveStatusLabel(item.status)}`}
                </TextPrimitive>
              </Box>
            </Box>

            <Box
              style={{
                display: "inline-flex",
                flexDirection: "row",
                gap: tokens.spacing["1"] ?? 4,
              }}
            >
              {isError && onRetryFile !== undefined ? (
                <PressablePrimitive
                  ariaLabel={`Retry ${item.name}`}
                  disabled={isDisabled}
                  onPress={() => {
                    onRetryFile(item.id);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 26,
                    height: 26,
                    padding: 0,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    color: schemeTokens.foreground,
                    cursor: isDisabled ? "not-allowed" : "pointer",
                  }}
                  testId={testId !== undefined ? `${testId}-retry-${item.id}` : undefined}
                  type="button"
                >
                  <Icon name="arrow-clockwise" size={14} />
                </PressablePrimitive>
              ) : null}

              {onRemoveFile !== undefined ? (
                <PressablePrimitive
                  ariaLabel={`Remove ${item.name}`}
                  disabled={isDisabled}
                  onPress={() => {
                    onRemoveFile(item.id);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 26,
                    height: 26,
                    padding: 0,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    color: schemeTokens.foregroundMuted,
                    cursor: isDisabled ? "not-allowed" : "pointer",
                  }}
                  testId={testId !== undefined ? `${testId}-remove-${item.id}` : undefined}
                  type="button"
                >
                  <Icon name="x-lg" size={14} />
                </PressablePrimitive>
              ) : null}
            </Box>
          </Box>

          <Box
            ariaLabel={`${item.name} upload progress`}
            ariaValueMax={100}
            ariaValueMin={0}
            ariaValueNow={progress}
            role="progressbar"
            style={{
              position: "relative",
              width: "100%",
              height: 4,
              borderRadius: tokens.radii.full,
              backgroundColor: schemeTokens.ramps.neutral.step4,
              overflow: "hidden",
            }}
            testId={testId !== undefined ? `${testId}-progress-${item.id}` : undefined}
          >
            <Box
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                insetInlineStart: 0,
                width: "100%",
                transformOrigin: isRtl ? "right center" : "left center",
                transform: `scaleX(${String(progress / 100)})`,
                backgroundColor: barColor,
                transition: reducedMotion
                  ? undefined
                  : "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease), background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
              }}
            />
          </Box>
        </Box>
      </SurfaceFrame>
    </Box>
  );
}

export function FileUpload(props: FileUploadProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const [dragOver, setDragOver] = useState(false);
  const [dropzoneFocused, setDropzoneFocused] = useState(false);
  const [rejectionMessages, setRejectionMessages] = useState<readonly string[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const rootNodeRef = useRef<unknown>(null);
  const rowNodesRef = useRef<Map<number, unknown>>(new Map());
  const pendingFocusIdRef = useRef<string | null>(null);
  // lastDropSlot is an insertion slot: i means "before row i", files.length means "after the last row".
  const dragSessionRef = useRef<{
    readonly fromIndex: number;
    readonly pointerId: number;
    readonly startX: number;
    readonly startY: number;
    activated: boolean;
    lastDropSlot: number;
  } | null>(null);

  const isDisabled = props.disabled === true;
  const isAtMax = props.maxFiles !== undefined && props.files.length >= props.maxFiles;
  const dropzoneDisabled = isDisabled || isAtMax;
  const canReorder =
    props.reorderable !== false &&
    props.onReorderFiles !== undefined &&
    !isDisabled &&
    config.interaction.dragAndDrop.enabled &&
    props.files.length > 1;
  const dropPreviewStyle = config.interaction.dragAndDrop.dropPreviewStyle;

  const derivedValidationError = useMemo(() => {
    if (props.errorMessage !== undefined && props.errorMessage.length > 0) {
      return props.errorMessage;
    }
    if (rejectionMessages.length > 0) {
      return rejectionMessages.join(" ");
    }
    if (props.maxFiles !== undefined && props.files.length > props.maxFiles) {
      return `Maximum of ${props.maxFiles} files allowed.`;
    }
    if (props.maxSizeBytes !== undefined) {
      for (const file of props.files) {
        if (file.size > props.maxSizeBytes) {
          return `${file.name} exceeds maximum size of ${formatFileSize(props.maxSizeBytes)}.`;
        }
      }
    }
    return undefined;
  }, [props.errorMessage, rejectionMessages, props.maxFiles, props.maxSizeBytes, props.files]);

  const helperSummary = useMemo(() => {
    if (props.helperText !== undefined) {
      return props.helperText;
    }
    const parts: string[] = [];
    if (props.accept !== undefined && props.accept.length > 0) {
      parts.push(`Accepted: ${props.accept.join(", ")}`);
    }
    if (props.maxSizeBytes !== undefined) {
      parts.push(`Max size: ${formatFileSize(props.maxSizeBytes)}`);
    }
    if (props.maxFiles !== undefined) {
      parts.push(`Up to ${props.maxFiles} files`);
    }
    return parts.length > 0 ? parts.join(" · ") : "Select files to upload";
  }, [props.helperText, props.accept, props.maxSizeBytes, props.maxFiles]);

  const {
    onBrowsePress,
    onFilesAdded,
    onFilesRejected,
    onReorderFiles,
    onRemoveFile,
    onRetryFile,
    accept,
    maxSizeBytes,
    maxFiles,
    multiple,
    ref: forwardedRef,
  } = props;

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
      tactile.trigger("impactLight");
      onRemoveFile?.(fileId);
    },
    [onRemoveFile, tactile],
  );

  const handleRetryWithFeedback = useCallback(
    (fileId: string): void => {
      tactile.trigger("selection");
      onRetryFile?.(fileId);
    },
    [onRetryFile, tactile],
  );

  const handleReorder = useCallback(
    (fromIndex: number, toIndex: number): void => {
      if (!canReorder || onReorderFiles === undefined) {
        return;
      }
      if (toIndex < 0 || toIndex >= props.files.length) {
        tactile.trigger("boundary");
        return;
      }
      if (fromIndex === toIndex) {
        return;
      }
      const nextFiles = reorderFileItems(props.files, fromIndex, toIndex);
      tactile.trigger("snap");
      onReorderFiles(nextFiles);
    },
    [canReorder, onReorderFiles, props.files, tactile],
  );

  const resolveDropSlotFromY = useCallback(
    (clientY: number): number => {
      for (let i = 0; i < props.files.length; i += 1) {
        const node = rowNodesRef.current.get(i);
        if (isMeasurableRowNode(node)) {
          const rect = node.getBoundingClientRect();
          if (clientY < rect.top + rect.height / 2) {
            return i;
          }
        }
      }
      return props.files.length;
    },
    [props.files.length],
  );

  // Moving a focused row down makes React re-insert its DOM node, which drops focus; put it back
  // so Alt+Arrow can be pressed repeatedly.
  useEffect(() => {
    const pendingId = pendingFocusIdRef.current;
    if (pendingId === null) {
      return;
    }
    pendingFocusIdRef.current = null;
    const nextIndex = props.files.findIndex((file) => file.id === pendingId);
    if (nextIndex !== -1) {
      focusDomElement(rowNodesRef.current.get(nextIndex));
    }
  }, [props.files]);

  const existingFileCount = props.files.length;

  const handleFilesSelected = useCallback(
    (pickedFiles: readonly FileUploadCandidate[]): void => {
      if (dropzoneDisabled || pickedFiles.length === 0) {
        return;
      }
      const candidates: readonly FileUploadCandidate[] = pickedFiles.map((file) => ({
        name: file.name,
        size: file.size,
        type: file.type,
        previewUrl: file.previewUrl,
      }));
      const validation = validateFileCandidates({
        candidates,
        existingCount: existingFileCount,
        accept,
        maxSizeBytes,
        maxFiles,
        multiple,
      });

      if (validation.rejections.length > 0) {
        setRejectionMessages(validation.errors);
        tactile.trigger("warningError");
        if (onFilesRejected !== undefined) {
          onFilesRejected(validation.rejections);
        }
      } else {
        setRejectionMessages([]);
      }

      if (validation.accepted.length > 0 && onFilesAdded !== undefined) {
        tactile.trigger("selection");
        onFilesAdded(validation.accepted);
      }
    },
    [
      dropzoneDisabled,
      existingFileCount,
      accept,
      maxSizeBytes,
      maxFiles,
      multiple,
      tactile,
      onFilesRejected,
      onFilesAdded,
    ],
  );

  useEffect(() => {
    const node = rootNodeRef.current;
    if (!isEventTargetLike(node)) {
      return undefined;
    }
    const onPaste = (event: unknown): void => {
      if (dropzoneDisabled) {
        return;
      }
      const candidates = extractPastedFileCandidates(event);
      if (candidates.length > 0) {
        handleFilesSelected(candidates);
      }
    };
    node.addEventListener("paste", onPaste);
    return (): void => {
      node.removeEventListener("paste", onPaste);
    };
  }, [dropzoneDisabled, handleFilesSelected]);

  let dropzoneState: SurfaceInteractionState = "rest";
  if (dropzoneDisabled) {
    dropzoneState = "disabled";
  } else if (dragOver || dropzoneFocused) {
    dropzoneState = "focus";
  }

  let dropzoneTone: "danger" | "brand" | "neutral" = "neutral";
  if (derivedValidationError !== undefined) {
    dropzoneTone = "danger";
  } else if (dragOver) {
    dropzoneTone = "brand";
  }

  const shakeAnimation = useShakeOnInvalid(derivedValidationError !== undefined, reducedMotion);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const dropzoneBorderWidth = Math.max(1, config.surface.border.width);
  let dropzoneBorderColor = schemeTokens.borderStrong;
  if (derivedValidationError !== undefined) {
    dropzoneBorderColor = schemeTokens.ramps.danger.step8;
  } else if (dragOver) {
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
        ...props.style,
      }}
      testId={props.testId}
    >
      <FilePickerPrimitive
        accept={
          props.accept !== undefined && props.accept.length > 0 ? props.accept.join(",") : undefined
        }
        disabled={dropzoneDisabled}
        multiple={props.multiple !== false}
        onDragStateChange={setDragOver}
        onFilesSelected={handleFilesSelected}
        style={{ width: "100%" }}
        testId={props.testId !== undefined ? `${props.testId}-picker` : undefined}
      >
        {({ openPicker }) => (
          <PressablePrimitive
            ariaLabel={props.dropzoneLabel ?? "Upload files"}
            disabled={dropzoneDisabled}
            onBlur={() => {
              setDropzoneFocused(false);
            }}
            onFocus={() => {
              setDropzoneFocused(shouldShowFocusRing());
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
              scale={dragOver && !dropzoneDisabled && !reducedMotion ? 1.015 : 1}
              style={{ width: "100%" }}
              tier="micro"
            >
              <SurfaceFrame
                as="span"
                emphasis="outline"
                focused={dropzoneFocused}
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
                  backgroundColor: dragOver ? schemeTokens.ramps.brand.step2 : undefined,
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
                  animation: shakeAnimation,
                  boxSizing: "border-box",
                  width: "100%",
                }}
                tier="recessed"
                tone={dropzoneTone}
              >
                <Icon color={schemeTokens.foregroundMuted} name="cloud-arrow-up" size={20} />
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.sm.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                    color: schemeTokens.foreground,
                  }}
                >
                  {props.dropzoneLabel ?? "Drop files here or click to browse"}
                </TextPrimitive>
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.foregroundMuted,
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
          <Icon color={schemeTokens.ramps.danger.step11} name="exclamation-circle" size={14} />
          <TextPrimitive
            as="span"
            style={{
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: resolveFontWeight(config.typography.weights.medium),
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
            const isBeingDragged = draggedIndex === idx;
            const isMovingSlot =
              draggedIndex !== null &&
              dropTargetIndex !== null &&
              dropTargetIndex !== draggedIndex &&
              dropTargetIndex !== draggedIndex + 1;
            const isDropBefore = isMovingSlot && dropTargetIndex === idx;
            const isDropAfter =
              isMovingSlot &&
              idx === props.files.length - 1 &&
              dropTargetIndex === props.files.length;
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
                  const session = dragSessionRef.current;
                  if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
                    return;
                  }
                  // A cancelled gesture (e.g. the browser took over for scrolling) must not reorder.
                  dragSessionRef.current = null;
                  if (session.activated) {
                    safeReleasePointerCapture(event.currentTarget, session.pointerId);
                  }
                  setDraggedIndex(null);
                  setDropTargetIndex(null);
                }}
                onDragEnd={(event) => {
                  const session = dragSessionRef.current;
                  if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
                    return;
                  }
                  dragSessionRef.current = null;
                  if (session.activated) {
                    safeReleasePointerCapture(event.currentTarget, session.pointerId);
                    const toIndex =
                      session.lastDropSlot > session.fromIndex
                        ? session.lastDropSlot - 1
                        : session.lastDropSlot;
                    if (toIndex !== session.fromIndex) {
                      handleReorder(session.fromIndex, toIndex);
                    }
                  }
                  setDraggedIndex(null);
                  setDropTargetIndex(null);
                }}
                onDragMove={(event) => {
                  const session = dragSessionRef.current;
                  if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
                    return;
                  }
                  if (!session.activated) {
                    const dist = Math.hypot(
                      event.clientX - session.startX,
                      event.clientY - session.startY,
                    );
                    if (dist < config.interaction.dragAndDrop.activationDistancePx) {
                      return;
                    }
                    session.activated = true;
                    safeSetPointerCapture(event.currentTarget, session.pointerId);
                    setDraggedIndex(session.fromIndex);
                    tactile.trigger("dragStart");
                  }
                  const nextDrop = resolveDropSlotFromY(event.clientY);
                  if (nextDrop !== session.lastDropSlot) {
                    session.lastDropSlot = nextDrop;
                    setDropTargetIndex(nextDrop);
                    tactile.trigger("selection");
                  }
                }}
                onDragStartAttempt={(event) => {
                  if (!canReorder) {
                    return;
                  }
                  dragSessionRef.current = {
                    fromIndex: idx,
                    pointerId: event.pointerId ?? 1,
                    startX: event.clientX,
                    startY: event.clientY,
                    activated: false,
                    lastDropSlot: idx,
                  };
                }}
                onKeyboardReorder={(direction) => {
                  const targetIndex = idx + direction;
                  if (targetIndex >= 0 && targetIndex < props.files.length) {
                    pendingFocusIdRef.current = item.id;
                  }
                  handleReorder(idx, targetIndex);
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
