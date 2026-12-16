/** A stat's types (see Stat.svelte). */

/** Under a hero stat's label: how it moved since the runs before, in the good colour when it got better. */
export interface StatDelta {
  text: string;
  good?: boolean;
}
