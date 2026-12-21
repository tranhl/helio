/** A stepper's types (see Stepper.svelte). */

/** One of a stepper's two buttons: its name, read out as its only words. What a press does is the stepper's. */
export interface Step {
  label: string;
  id?: string;
  /** Said on hover: why it goes no further, say. */
  title?: string;
}
