export interface BoxState {
  readonly tag:
    | "div"
    | "span"
    | "section"
    | "article"
    | "header"
    | "footer"
    | "main"
    | "nav"
    | "aside"
    | "ul"
    | "ol"
    | "li"
    | "dl"
    | "dt"
    | "dd"
    | "figure"
    | "figcaption"
    | "blockquote"
    | "pre"
    | "fieldset"
    | "legend"
    | "form";
  readonly desktopDragRegion: "drag" | "no-drag" | undefined;
}
