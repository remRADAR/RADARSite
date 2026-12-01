/**
 * Type surface for the vendored Framer component
 * `src/components/charts/framer/CrumpledPaperReveal.js`.
 */

import type { CSSProperties, ComponentType } from "react";

export type CrumpledPaperImage = {
  src: string;
  alt?: string;
  srcSet?: string;
  positionX?: string;
  positionY?: string;
};

export type CrumpledPaperTransition = {
  type?: "tween" | "spring" | "inertia";
  duration?: number;
  delay?: number;
  ease?: [number, number, number, number] | string;
};

export type CrumpledPaperRevealProps = {
  image?: CrumpledPaperImage | string;
  alt?: string;
  fold?: "none" | "half" | "thirds";
  link?: string;
  newTab?: boolean;
  trigger?: "hover" | "click" | "inView" | "scroll";
  replay?: boolean;
  startState?: "crumpled" | "flat";
  transition?: CrumpledPaperTransition;
  shape?: number;
  ratio?: "4:5" | "3:4" | "2:3" | "1:1" | "4:3" | "3:2";
  paper?: string;
  border?: string;
  radius?: string;
  creases?: number;
  finish?: "matte" | "satin" | "gloss";
  light?: number;
  ballSize?: number;
  shadow?: string;
  focusColor?: string;
  onUnfold?: () => void;
  onCrumple?: () => void;
  style?: CSSProperties;
  className?: string;
};

declare const CrumpledPaperReveal: ComponentType<CrumpledPaperRevealProps>;
export default CrumpledPaperReveal;
