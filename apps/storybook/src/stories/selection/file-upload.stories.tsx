import { useState } from "react";

import { FileUpload, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type FileUploadFiles = ComponentProps<typeof FileUpload>["files"];
type FileUploadItem = FileUploadFiles[number];
type FileUploadOnAdded = NonNullable<ComponentProps<typeof FileUpload>["onFilesAdded"]>;
type FileUploadCandidates = Parameters<FileUploadOnAdded>[0];

const initialFiles: FileUploadFiles = [
  {
    id: "file-1",
    name: "design-tokens-v2.json",
    size: 48_200,
    type: "application/json",
    progress: 100,
    status: "complete",
  },
  {
    id: "file-2",
    name: "hero-banner.png",
    size: 1_240_000,
    type: "image/png",
    progress: 64,
    status: "uploading",
  },
  {
    id: "file-3",
    name: "archive-export.zip",
    size: 9_800_000,
    type: "application/zip",
    status: "error",
    errorMessage: "Exceeds 5 MB file size limit.",
  },
];

const meta = {
  title: "Components/Selection/FileUpload",
  component: FileUpload,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Drag-and-drop and file-browser upload control featuring image thumbnail previews, MIME/extension accept validation, size and count limits, upload progress bars, and retry/remove actions.",
      },
    },
  },
  argTypes: {
    accept: {
      control: "object",
      description: "Allowed MIME types or file extensions (e.g. image/*, .json, .pdf).",
      table: { category: "Behavior" },
    },
    maxSizeBytes: {
      control: "number",
      description: "Maximum permitted size per file in bytes.",
      table: { category: "Behavior" },
    },
    maxFiles: {
      control: "number",
      description: "Maximum total number of files accepted in the queue.",
      table: { category: "Behavior" },
    },
    multiple: {
      control: "boolean",
      description: "Allows selecting multiple files in a single picker dialog.",
      table: { category: "Behavior" },
    },
    disabled: {
      control: "boolean",
      description: "Disables dropping, browsing, and file queue actions.",
      table: { category: "State" },
    },
    dropzoneLabel: {
      control: "text",
      description: "Primary call-to-action label rendered inside the dropzone.",
      table: { category: "Content" },
    },
    helperText: {
      control: "text",
      description: "Supplemental constraint text rendered below the dropzone label.",
      table: { category: "Content" },
    },
    errorMessage: {
      control: "text",
      description: "Validation error banner displayed when file constraints fail.",
      table: { category: "Content" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the file upload region.",
      table: { category: "Accessibility" },
    },
    onFilesAdded: {
      action: "filesAdded",
      description: "Callback fired with accepted file candidates.",
      table: { category: "Events" },
    },
    onFilesRejected: {
      action: "filesRejected",
      description: "Callback fired with rejected file names and constraint failure reasons.",
      table: { category: "Events" },
    },
    onRemoveFile: {
      action: "fileRemoved",
      description: "Callback fired with the file id when the user removes a queued item.",
      table: { category: "Events" },
    },
    onRetryFile: {
      action: "fileRetried",
      description: "Callback fired with the file id when the user retries a failed upload.",
      table: { category: "Events" },
    },
    onBrowsePress: {
      action: "browsePressed",
      description: "Callback fired when the browse button is activated.",
      table: { category: "Events" },
    },
  },
  args: {
    files: initialFiles,
    accept: ["image/*", ".json", ".pdf"],
    maxSizeBytes: 5_242_880,
    maxFiles: 5,
    multiple: true,
    disabled: false,
    dropzoneLabel: "Drop assets here or browse files",
    helperText: "Supports PNG, SVG, PDF, and JSON up to 5 MB each.",
    ariaLabel: "Asset uploader",
  },
} satisfies Meta<typeof FileUpload>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function InteractiveFileUploadDemo() {
  const [files, setFiles] = useState<FileUploadFiles>(initialFiles);

  const handleFilesAdded = (candidates: FileUploadCandidates) => {
    const added: FileUploadItem[] = candidates.map((candidate, index) => ({
      id: `upload-${Date.now()}-${index}`,
      name: candidate.name,
      size: candidate.size,
      type: candidate.type,
      progress: 100,
      status: "complete",
    }));
    setFiles((prev) => [...prev, ...added]);
  };

  const handleRemoveFile = (fileId: string) => {
    setFiles((prev) => prev.filter((item) => item.id !== fileId));
  };

  const handleRetryFile = (fileId: string) => {
    setFiles((prev) =>
      prev.map((item) =>
        item.id === fileId
          ? { ...item, status: "uploading", progress: 40, errorMessage: undefined }
          : item,
      ),
    );
  };

  return (
    <Stack gap="3">
      <FileUpload
        accept={["image/*", ".json", ".pdf"]}
        ariaLabel="Interactive release assets upload"
        dropzoneLabel="Drop files here or click Browse"
        files={files}
        helperText="Click remove or retry on queued items to test state updates."
        maxFiles={5}
        maxSizeBytes={5_242_880}
        multiple
        onFilesAdded={handleFilesAdded}
        onRemoveFile={handleRemoveFile}
        onRetryFile={handleRetryFile}
      />
      <Text size="sm">Tracked files: {files.length}</Text>
    </Stack>
  );
}

export const InteractiveQueue: Story = { render: () => <InteractiveFileUploadDemo /> };

export const EmptyAndValidationError: Story = {
  args: {
    files: [],
    errorMessage: "Upload at least one release artifact before publishing.",
    dropzoneLabel: "Upload release bundle",
  },
};

export const DisabledState: Story = { args: { disabled: true, files: initialFiles.slice(0, 1) } };

const samplePreviewSvg = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2563EB"/><stop offset="100%" stop-color="#7C3AED"/></linearGradient></defs><rect width="96" height="96" rx="12" fill="url(#g)"/><circle cx="34" cy="36" r="10" fill="#FFFFFF" fill-opacity="0.9"/><path d="M16 74 L40 48 L58 64 L70 52 L82 74 Z" fill="#FFFFFF" fill-opacity="0.85"/></svg>',
)}`;

function ImagePreviewAndAcceptDemo() {
  const [files, setFiles] = useState<FileUploadFiles>([
    {
      id: "img-1",
      name: "brand-hero.svg",
      size: 18_420,
      type: "image/svg+xml",
      previewUrl: samplePreviewSvg,
      progress: 100,
      status: "complete",
    },
  ]);
  const [rejectionMessage, setRejectionMessage] = useState<string | undefined>(
    "Rejected report.docx: Only image/png, image/jpeg, and image/svg+xml files are accepted.",
  );

  return (
    <Stack gap="3">
      <FileUpload
        accept={["image/png", "image/jpeg", "image/svg+xml"]}
        ariaLabel="Image asset uploader with accept validation"
        dropzoneLabel="Drop PNG, JPEG, or SVG images here"
        errorMessage={rejectionMessage}
        files={files}
        helperText="Image thumbnails render automatically via previewUrl; unsupported MIME types trigger onFilesRejected."
        maxFiles={4}
        maxSizeBytes={2_097_152}
        multiple
        onFilesAdded={(candidates) => {
          setRejectionMessage(undefined);
          const nextItems: FileUploadItem[] = candidates.map((candidate, index) => ({
            id: `img-${Date.now()}-${index}`,
            name: candidate.name,
            size: candidate.size,
            type: candidate.type,
            previewUrl: candidate.previewUrl ?? samplePreviewSvg,
            progress: 100,
            status: "complete",
          }));
          setFiles((prev) => [...prev, ...nextItems]);
        }}
        onFilesRejected={(rejections) => {
          setRejectionMessage(
            rejections.map((entry) => `${entry.name}: ${entry.reason}`).join(" | "),
          );
        }}
        onRemoveFile={(fileId) => {
          setFiles((prev) => prev.filter((item) => item.id !== fileId));
        }}
      />
    </Stack>
  );
}

export const ImagePreviewAndAcceptValidation: Story = {
  render: () => <ImagePreviewAndAcceptDemo />,
};
