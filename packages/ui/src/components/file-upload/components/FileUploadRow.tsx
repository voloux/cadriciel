import { formatMessage, useVolouxMessages } from "@voloux/ui/i18n";
import {
  Box,
  Icon,
  MediaPrimitive,
  PressablePrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useStaggerDelay } from "../../../hooks/use-stagger-delay/index.js";
import { ButtonRadiusResolver, FontWeightStyleResolver } from "../../../shared/index.js";
import { FileUploadController } from "../controllers/file_upload_controller.js";
import { formatFileSize } from "../utils/format_file_size.js";

import type { ReactElement } from "react";

import type { FileUploadRowProps } from "../types/file_upload_row_props.js";

export function FileUploadRow(rowProps: FileUploadRowProps): ReactElement {
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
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
  const isRtl = useVolouxContext().direction === "rtl";
  const mediumWeight = FontWeightStyleResolver.resolve(config.typography.weights.medium);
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

  const progress = FileUploadController.resolveProgressValue(item);
  const isError = item.status === "error";
  const isComplete = item.status === "complete";
  const isImage = (item.type ?? "").toLowerCase().startsWith("image/");
  const imagePreviewUrl =
    isImage && item.previewUrl !== undefined && item.previewUrl.length > 0
      ? item.previewUrl
      : undefined;
  const barColor = FileUploadController.resolveBarColor(
    isError,
    isComplete,
    schemeTokens.ramps.danger.step9,
    schemeTokens.ramps.success.step9,
    schemeTokens.ramps.brand.step9,
  );

  return (
    <Box
      holdsTouch={canReorder ? isBeingDragged : undefined}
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
        touchAction:
          canReorder && !config.interaction.dragAndDrop.touchLongPressToDrag ? "none" : undefined,
        userSelect: canReorder ? "none" : undefined,
        boxShadow: dropLineShadow,
        borderRadius: showDropGhost ? tokens.radii.md : undefined,
        backgroundColor: showDropGhost
          ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
          : undefined,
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
                    width: TextScaleResolver.resolveRoom(tokens, 40),
                    height: TextScaleResolver.resolveRoom(tokens, 40),
                    borderRadius: tokens.radii.sm,
                    backgroundColor: TonalFillResolver.resolve(schemeTokens),
                    flexShrink: 0,
                  }}
                  testId={testId !== undefined ? `${testId}-icon-${item.id}` : undefined}
                >
                  <Icon
                    color={schemeTokens.foregroundMuted}
                    name={isImage ? "image" : "file-earmark"}
                    size={TextScaleResolver.resolve(tokens, 18)}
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
                    : `${formatFileSize(item.size)} · ${FileUploadController.resolveStatusLabel(item.status)}`}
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
                    width: TextScaleResolver.resolveRoom(tokens, 26),
                    height: TextScaleResolver.resolveRoom(tokens, 26),
                    padding: 0,
                    borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    color: schemeTokens.foreground,
                    cursor: isDisabled ? "not-allowed" : "pointer",
                    opacity: isDisabled ? config.interaction.disabledOpacity : 1,
                  }}
                  testId={testId !== undefined ? `${testId}-retry-${item.id}` : undefined}
                  type="button"
                >
                  <Icon name="arrow-clockwise" size="sm" />
                </PressablePrimitive>
              ) : null}

              {onRemoveFile !== undefined ? (
                <PressablePrimitive
                  ariaLabel={formatMessage(messages.removeItem, { label: item.name })}
                  disabled={isDisabled}
                  onPress={() => {
                    onRemoveFile(item.id);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: TextScaleResolver.resolveRoom(tokens, 26),
                    height: TextScaleResolver.resolveRoom(tokens, 26),
                    padding: 0,
                    borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    color: schemeTokens.foregroundMuted,
                    cursor: isDisabled ? "not-allowed" : "pointer",
                    opacity: isDisabled ? config.interaction.disabledOpacity : 1,
                  }}
                  testId={testId !== undefined ? `${testId}-remove-${item.id}` : undefined}
                  type="button"
                >
                  <Icon name="x-lg" size="sm" />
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
              backgroundColor: TonalFillResolver.resolve(schemeTokens, "medium"),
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
