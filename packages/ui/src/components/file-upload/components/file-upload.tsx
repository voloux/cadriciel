import { useCallback, useMemo, useState } from "react";

import { MotionView, useHaptics, useReducedMotion } from "@voloux/motion";
import {
  Box,
  FilePickerPrimitive,
  MediaPrimitive,
  PressablePrimitive,
  StructuralIcon,
  TextPrimitive,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { useStaggerDelay } from "../../../hooks/use-stagger-delay.js";
import { formatFileSize } from "../utils/format-file-size.js";
import { validateFileCandidates } from "../utils/validate-file-candidates.js";

import type { ReactElement } from "react";

import type { SurfaceInteractionState } from "@voloux/surface";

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

interface FileUploadRowProps {
  readonly item: FileUploadItem;
  readonly index: number;
  readonly isDisabled: boolean;
  readonly testId: string | undefined;
  readonly reducedMotion: boolean;
  readonly onRetryFile: ((id: string) => void) | undefined;
  readonly onRemoveFile: ((id: string) => void) | undefined;
}

function FileUploadRow(rowProps: FileUploadRowProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const { item, index, isDisabled, testId, reducedMotion, onRetryFile, onRemoveFile } = rowProps;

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
        role="listitem"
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
                <StructuralIcon
                  color={schemeTokens.foregroundMuted}
                  name={isImage ? "image" : "file"}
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
                  fontWeight: 500,
                  color: schemeTokens.foreground,
                }}
              >
                {item.name}
              </TextPrimitive>
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.xs.fontSize,
                  color: isError ? schemeTokens.ramps.danger.step11 : schemeTokens.foregroundMuted,
                }}
              >
                {item.errorMessage !== undefined
                  ? `${formatFileSize(item.size)} · ${item.errorMessage}`
                  : `${formatFileSize(item.size)} · ${resolveStatusLabel(item.status)}`}
              </TextPrimitive>
            </Box>
          </Box>

          <Box
            style={{ display: "inline-flex", flexDirection: "row", gap: tokens.spacing["1"] ?? 4 }}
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
                <StructuralIcon name="refresh" size={14} />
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
                <StructuralIcon name="close" size={14} />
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
              left: 0,
              width: "100%",
              transformOrigin: "left center",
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
  );
}

export function FileUpload(props: FileUploadProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const [dragOver, setDragOver] = useState(false);
  const [rejectionMessages, setRejectionMessages] = useState<readonly string[]>([]);

  const isDisabled = props.disabled === true;
  const isAtMax = props.maxFiles !== undefined && props.files.length >= props.maxFiles;
  const dropzoneDisabled = isDisabled || isAtMax;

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
    onRemoveFile,
    onRetryFile,
    accept,
    maxSizeBytes,
    maxFiles,
    multiple,
  } = props;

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
        haptics.trigger("warningError");
        if (onFilesRejected !== undefined) {
          onFilesRejected(validation.rejections);
        }
      } else {
        setRejectionMessages([]);
      }

      if (validation.accepted.length > 0 && onFilesAdded !== undefined) {
        haptics.trigger("selection");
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
      haptics,
      onFilesRejected,
      onFilesAdded,
    ],
  );

  let dropzoneState: SurfaceInteractionState = "rest";
  if (dropzoneDisabled) {
    dropzoneState = "disabled";
  } else if (dragOver) {
    dropzoneState = "focus";
  }

  let dropzoneTone: "danger" | "brand" | "neutral" = "neutral";
  if (derivedValidationError !== undefined) {
    dropzoneTone = "danger";
  } else if (dragOver) {
    dropzoneTone = "brand";
  }

  const shakeAnimation = useShakeOnInvalid(derivedValidationError !== undefined, reducedMotion);

  const fontFamily = config.typography.fontFamily.sans.join(", ");

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "File upload"}
      id={props.id}
      ref={props.ref}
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
            onPress={() => {
              if (dropzoneDisabled) {
                return;
              }
              haptics.trigger("selection");
              openPicker();
              if (onBrowsePress !== undefined) {
                onBrowsePress();
              }
            }}
            style={{
              padding: 0,
              borderWidth: 0,
              backgroundColor: "transparent",
              width: "100%",
              cursor: dropzoneDisabled ? "not-allowed" : "pointer",
            }}
            testId={props.testId !== undefined ? `${props.testId}-dropzone` : undefined}
            type="button"
          >
            <MotionView
              scale={dragOver && !dropzoneDisabled && !reducedMotion ? 1.015 : 1}
              style={{ width: "100%" }}
              tier="micro"
            >
              <SurfaceFrame
                emphasis="outline"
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
                  borderStyle: "dashed",
                  backgroundColor: dragOver ? schemeTokens.ramps.brand.step2 : undefined,
                  boxShadow: dragOver ? `0 0 0 3px ${schemeTokens.ramps.brand.step4}` : undefined,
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
                <StructuralIcon color={schemeTokens.foregroundMuted} name="upload" size={20} />
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.sm.fontSize,
                    fontWeight: 600,
                    color: schemeTokens.foreground,
                  }}
                >
                  {props.dropzoneLabel ?? "Drop files here or click to browse"}
                </TextPrimitive>
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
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
          <StructuralIcon color={schemeTokens.ramps.danger.step11} name="alert-circle" size={14} />
          <TextPrimitive
            as="span"
            style={{
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: 500,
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
          {props.files.map((item, idx) => (
            <FileUploadRow
              index={idx}
              isDisabled={isDisabled}
              item={item}
              key={item.id}
              onRemoveFile={onRemoveFile}
              onRetryFile={onRetryFile}
              reducedMotion={reducedMotion}
              testId={props.testId}
            />
          ))}
        </Box>
      ) : null}
    </Box>
  );
}
