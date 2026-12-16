/** A legend's types (see Legend.svelte and legend.ts). */
import type { IconName } from '../icon/icons.types.ts';

/** One line of a legend: a swatch drawn as the mark it stands for is, and what that mark means. */
export interface LegendItem {
  /** The swatch's classes beside `key-swatch`: the mark's own, so it's drawn as the mark is (see ui/legend/key.css). */
  swatch: string;
  /** What the mark carries, drawn on the swatch too: a note's number. */
  digit?: string;
  /** An icon the mark carries in place of a number: the tick on a place of the walk's neck once a run is over. */
  icon?: IconName;
  text: string;
}

/** A legend's marks of one kind. Its label is read out, and shown over them once a legend has two groups or more. */
export interface LegendGroup {
  label: string;
  items: LegendItem[];
}

/** The edges of a box on screen, in px from the screen's top left. */
export interface Edges {
  top: number;
  bottom: number;
  right: number;
}

export interface Size {
  width: number;
  height: number;
}

/** Where the popover goes, in px from the screen's top left, and the most it may be tall there. */
export interface Placement {
  top: number;
  left: number;
  maxHeight: number;
}
