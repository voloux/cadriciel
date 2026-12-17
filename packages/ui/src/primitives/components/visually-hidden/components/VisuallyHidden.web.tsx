import type { CSSProperties, ReactElement } from "react";

import type { VisuallyHiddenProps } from "../types/visually_hidden_props.js";

export function VisuallyHidden(props: VisuallyHiddenProps): ReactElement {
  const Tag = props.as ?? "span";
  const srOnlyStyle: CSSProperties = {
    position: "absolute",
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
    border: 0,
    pointerEvents: "none",
  };

  return (
    <Tag
      data-testid={props.testId}
      data-vx-visually-hidden="true"
      id={props.id}
      style={srOnlyStyle}
    >
      {props.children}
    </Tag>
  );
}
