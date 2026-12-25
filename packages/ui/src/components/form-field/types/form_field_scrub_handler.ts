/** Changes the value of a control while its label is dragged sideways. */
export type FormFieldScrubHandler = (
  deltaPx: number,
  multipliers: { readonly shift: boolean; readonly alt: boolean },
) => void;
