/**
 * Minimal stand-in for the `framer` runtime.
 *
 * The vendored CrumpledPaperReveal module imports `addPropertyControls`,
 * `ControlType` and `useIsStaticRenderer` from "framer". Those exist only
 * inside the Framer editor. Outside it we need addPropertyControls to be a
 * no-op, ControlType to be a plain object of string keys, and
 * useIsStaticRenderer to return false so the live WebGL sheet renders.
 */

export const ControlType = {
  Array: "array",
  Boolean: "boolean",
  BorderRadius: "borderRadius",
  BoxShadow: "boxShadow",
  Color: "color",
  ComponentInstance: "componentInstance",
  Date: "date",
  Enum: "enum",
  EventHandler: "eventHandler",
  File: "file",
  FormattedText: "formattedText",
  FusedNumber: "fusedNumber",
  Image: "image",
  Link: "link",
  Number: "number",
  Padding: "padding",
  ResponsiveImage: "responsiveImage",
  RichText: "richText",
  String: "string",
  Transition: "transition",
} as const;

export type ControlTypeValue = (typeof ControlType)[keyof typeof ControlType];

/** Editor-only: registers the property panel. Nothing to do at runtime. */
export function addPropertyControls(
  ..._args: [component: unknown, controls: Record<string, unknown>]
): void {
  /* no-op outside the Framer editor */
}

/** True only inside the Framer canvas / thumbnail / export renderer. */
export function useIsStaticRenderer(): boolean {
  return false;
}
