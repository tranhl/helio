/** A stepper's types (see Stepper.svelte). */

/** One of a stepper's two buttons: its name, read out as its only words, and what a press does. */
export interface Step {
  label: string;
  onclick: () => void;
  disabled?: boolean;
  id?: string;
  /** Said on hover: why it goes no further, say. */
  title?: string;
}
