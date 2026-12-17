import {
  Controls,
  Description,
  DocsContext,
  Heading,
  Primary,
  Stories,
  Subtitle,
  Title,
  useOf,
} from "@storybook/addon-docs/blocks";
import { useContext } from "react";

import { useMvcController } from "@voloux/ui/core";

import { VolouxDocsPageController } from "../controllers/voloux_docs_page_controller.js";
import { QuickImportBar } from "./QuickImportBar.js";

import type { ReactElement } from "react";

import type { VolouxDocsPageState } from "../types/voloux_docs_page_state.js";

export function VolouxDocsPage(): ReactElement {
  const docsContext: unknown = useContext(DocsContext);
  const resolvedMeta: unknown = useOf("meta", ["meta"]);

  const [state, controller] = useMvcController<VolouxDocsPageState, VolouxDocsPageController>(
    () => new VolouxDocsPageController(),
    (instance) => {
      instance.syncContext(docsContext, resolvedMeta);
    },
  );

  const importSnippet = controller.getImportSnippet();

  return (
    <>
      <Title />
      <Subtitle />
      <Description />
      {state.componentMeta !== undefined ? (
        <QuickImportBar
          componentName={state.componentMeta.componentName}
          domainLabel={state.componentMeta.domainLabel}
          isDark={state.isDark}
          importMode={state.importMode}
          importSnippet={importSnippet}
          copied={state.copied}
          onSelectMode={(nextMode) => {
            controller.selectImportMode(nextMode);
          }}
          onCopy={() => {
            void controller.copySnippet();
          }}
        />
      ) : null}
      <Primary />
      <Heading>Props &amp; Live Controls</Heading>
      <Controls />
      <Stories includePrimary={false} />
    </>
  );
}
