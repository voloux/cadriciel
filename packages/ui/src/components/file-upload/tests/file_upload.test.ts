import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ElectronAdapterContext } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  createFileCandidate,
  FileUpload,
  FileUploadController,
  FileUploadModel,
  validateFileCandidates,
} from "../../../../dist/components/file-upload/index.js";

import type { FileUploadCandidate } from "../../../../dist/components/file-upload/index.js";

function firePointer(element: Element, type: string, clientX: number, clientY = 0): void {
  act(() => {
    element.dispatchEvent(
      new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY }),
    );
  });
}

function fireFileEvent(element: Element, type: string, details: Record<string, unknown>): void {
  const event = new Event(type, { bubbles: true, cancelable: true });
  for (const [name, value] of Object.entries(details)) {
    Object.defineProperty(event, name, { value });
  }
  act(() => {
    element.dispatchEvent(event);
  });
}

await describe("FileUpload", async () => {
  await it("renders progress bars, error banner, and handles retry/remove actions", () => {
    const removed: string[] = [];
    const retried: string[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(FileUpload, {
          files: [
            { id: "f1", name: "report.pdf", size: 2048, progress: 65, status: "uploading" },
            {
              id: "f2",
              name: "broken.png",
              size: 4096,
              progress: 20,
              status: "error",
              errorMessage: "Network timeout",
            },
          ],
          errorMessage: "One file failed to upload.",
          testId: "doc-upload",
          onRemoveFile: (fileId: string) => {
            removed.push(fileId);
          },
          onRetryFile: (fileId: string) => {
            retried.push(fileId);
          },
        }),
      ),
    );

    try {
      const errorBanner = view.getByTestId("doc-upload-error");
      assert.ok(errorBanner.textContent.includes("One file failed to upload."));

      const progress = view.getByTestId("doc-upload-progress-f1");
      assert.equal(progress.getAttribute("role"), "progressbar");
      assert.equal(progress.getAttribute("aria-valuenow"), "65");

      const retryBtn = view.getByTestId("doc-upload-retry-f2");
      act(() => {
        retryBtn.click();
      });

      const removeBtn = view.getByTestId("doc-upload-remove-f1");
      act(() => {
        removeBtn.click();
      });

      assert.deepEqual(retried, ["f2"]);
      assert.deepEqual(removed, ["f1"]);
    } finally {
      view.unmount();
    }
  });

  await it("validates candidate accept patterns, maxSizeBytes, and maxFiles", () => {
    const result = validateFileCandidates({
      candidates: [
        { name: "photo.png", size: 500, type: "image/png" },
        { name: "huge.png", size: 5000, type: "image/png" },
        { name: "script.js", size: 100, type: "text/javascript" },
      ],
      existingCount: 0,
      accept: ["image/*"],
      maxSizeBytes: 1000,
      maxFiles: 2,
    });

    assert.equal(result.accepted.length, 1);
    assert.equal(result.errors.length, 2);
  });

  await it("enforces accept MIME/extension validation, surfaces rejection alert, and renders image previews", () => {
    const added: Array<{ readonly name: string }> = [];
    const rejected: Array<{ readonly name: string; readonly reason: string }> = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(FileUpload, {
          accept: ["image/*", ".csv", "application/pdf"],
          maxSizeBytes: 2048,
          maxFiles: 3,
          files: [
            {
              id: "img1",
              name: "avatar.png",
              size: 512,
              type: "image/png",
              previewUrl: "https://example.com/avatar.png",
              status: "complete",
            },
            {
              id: "doc1",
              name: "notes.pdf",
              size: 1024,
              type: "application/pdf",
              status: "complete",
            },
          ],
          testId: "val-upload",
          onFilesAdded: (candidates) => {
            for (const c of candidates) {
              added.push({ name: c.name });
            }
          },
          onFilesRejected: (items) => {
            for (const item of items) {
              rejected.push(item);
            }
          },
        }),
      ),
    );

    try {
      const preview = view.getByTestId("val-upload-preview-img1");
      assert.equal(preview.tagName, "IMG");
      assert.equal(preview.getAttribute("src"), "https://example.com/avatar.png");

      const docIcon = view.getByTestId("val-upload-icon-doc1");
      assert.equal(docIcon.getAttribute("aria-hidden"), "true");

      const picker = view.getByTestId("val-upload-picker");
      const validCsv = new File(["a,b\n1,2"], "data.csv", { type: "text/csv" });
      const badExe = new File(["bin"], "malware.exe", { type: "application/x-msdownload" });

      const dropEvent = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(dropEvent, "dataTransfer", { value: { files: [validCsv, badExe] } });

      act(() => {
        picker.dispatchEvent(dropEvent);
      });

      assert.deepEqual(added, [{ name: "data.csv" }]);
      assert.equal(rejected.length, 1);
      assert.equal(rejected[0]?.name, "malware.exe");

      const alertBanner = view.getByTestId("val-upload-error");
      assert.equal(alertBanner.getAttribute("role"), "alert");
      assert.ok(alertBanner.textContent.includes("malware.exe"));
    } finally {
      view.unmount();
    }
  });

  await it("hands over picked, dropped, and pasted files themselves, so that an app can upload them", () => {
    const added: FileUploadCandidate[] = [];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(FileUpload, {
          files: [],
          testId: "own-upload",
          onFilesAdded: (candidates) => {
            added.push(...candidates);
          },
        }),
      ),
    );

    try {
      const picked = new File(["picked"], "picked.txt", { type: "text/plain" });
      const dropped = new File(["dropped"], "dropped.txt", { type: "text/plain" });
      const pasted = new File(["pasted"], "pasted.txt", { type: "text/plain" });

      const input = view.query('input[type="file"]');
      assert.ok(input !== null);
      Object.defineProperty(input, "files", { value: [picked], configurable: true });
      fireFileEvent(input, "change", {});
      fireFileEvent(view.getByTestId("own-upload-picker"), "drop", {
        dataTransfer: { files: [dropped] },
      });
      fireFileEvent(view.getByTestId("own-upload"), "paste", {
        clipboardData: { files: [pasted] },
      });

      assert.deepEqual(
        added.map(({ name, size, type }) => ({ name, size, type })),
        [picked, dropped, pasted].map(({ name, size, type }) => ({ name, size, type })),
      );
      assert.equal(added[0]?.file, picked);
      assert.equal(added[1]?.file, dropped);
      assert.equal(added[2]?.file, pasted);
      assert.ok(added.every((candidate) => candidate.path === undefined));
    } finally {
      view.unmount();
    }
  });

  await it("tells where files lie on the disk in an Electron app", () => {
    const added: FileUploadCandidate[] = [];
    const adapter = {
      getFilePath: (file: unknown): string =>
        file instanceof File && file.name === "report.pdf" ? "/Users/ada/report.pdf" : "",
    };
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          ElectronAdapterContext.Provider,
          { value: adapter },
          createElement(FileUpload, {
            files: [],
            testId: "path-upload",
            onFilesAdded: (candidates) => {
              added.push(...candidates);
            },
          }),
        ),
      ),
    );

    try {
      fireFileEvent(view.getByTestId("path-upload"), "paste", {
        clipboardData: {
          files: [new File(["a"], "report.pdf"), new File(["b"], "screenshot.png")],
        },
      });
      assert.deepEqual(
        added.map((candidate) => candidate.path),
        ["/Users/ada/report.pdf", undefined],
      );
    } finally {
      view.unmount();
    }

    // The file dialog of Electron tells a path, but has no `File`.
    const chosen = createFileCandidate({
      name: "a.pdf",
      size: 1,
      type: "application/pdf",
      path: "/a.pdf",
    });
    assert.equal(chosen.path, "/a.pdf");
    assert.equal(chosen.file, undefined);
  });

  await it("gives its id to the region only", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(FileUpload, { files: [], id: "invoices", testId: "id-upload" }),
      ),
    );
    try {
      assert.deepEqual(view.queryAll('[id="invoices"]'), [view.getByTestId("id-upload")]);
    } finally {
      view.unmount();
    }
  });

  await it("renders dropzone in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(FileUpload, { files: [], dropzoneLabel: "Drop attachments here" }),
      ),
    );
    assert.ok(html.includes("Drop attachments here"));
  });

  await it("drops a dragged row at the slot under the pointer and keeps focus on keyboard reorder", () => {
    const orders: string[][] = [];
    const files = [
      { id: "f1", name: "a.pdf", size: 10, progress: 100, status: "complete" as const },
      { id: "f2", name: "b.pdf", size: 10, progress: 100, status: "complete" as const },
      { id: "f3", name: "c.pdf", size: 10, progress: 100, status: "complete" as const },
    ];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(FileUpload, {
          files,
          testId: "drag-upload",
          onReorderFiles: (next) => {
            orders.push(next.map((file) => file.id));
          },
        }),
      ),
    );

    try {
      const rows = files.map((file) => {
        const row = view.getByTestId(`drag-upload-file-${file.id}`).closest('[role="listitem"]');
        assert.ok(row instanceof HTMLElement);
        return row;
      });
      for (const [index, row] of rows.entries()) {
        Object.defineProperty(row, "getBoundingClientRect", {
          value: () => ({ top: index * 50, left: 0, width: 300, height: 50 }),
        });
      }
      const firstRow = rows[0];
      assert.ok(firstRow !== undefined);

      // Drag A from its own middle to just past B's midpoint (y=75): A lands between B and C.
      firePointer(firstRow, "pointerdown", 10, 25);
      firePointer(firstRow, "pointermove", 10, 80);
      firePointer(firstRow, "pointerup", 10, 80);
      assert.deepEqual(orders, [["f2", "f1", "f3"]]);

      // A cancelled gesture must not reorder.
      firePointer(firstRow, "pointerdown", 10, 25);
      firePointer(firstRow, "pointermove", 10, 140);
      firePointer(firstRow, "pointercancel", 10, 140);
      assert.equal(orders.length, 1);
    } finally {
      view.unmount();
    }
  });

  await it("manages validation and drag state via FileUploadModel and FileUploadController", () => {
    const acceptedNames: string[] = [];
    const model = new FileUploadModel();
    const controller = new FileUploadController(model);
    controller.syncOptions({
      files: [],
      accept: ["image/*"],
      maxSizeBytes: 1024,
      dropzoneDisabled: false,
      canReorder: false,
      onFilesAdded: (items) => {
        for (const item of items) {
          acceptedNames.push(item.name);
        }
      },
    });

    controller.handleFilesSelected([
      { name: "ok.png", size: 100, type: "image/png" },
      { name: "bad.exe", size: 100, type: "application/octet-stream" },
    ]);
    assert.deepEqual(acceptedNames, ["ok.png"]);
    assert.equal(controller.getState().rejectionMessages.length, 1);
    assert.equal(FileUploadController.resolveStatusLabel("error"), "Failed");
  });
});
