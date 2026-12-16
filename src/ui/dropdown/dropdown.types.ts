/** A dropdown's types (see Dropdown.svelte). */

/** A row of a dropdown's list: the value it picks and the words it shows. */
export interface DropdownOption<T> {
  value: T;
  label: string;
  /** The heading it sits under, as a select's optgroup; the rows under one heading come together. */
  group?: string;
  /** Takes it off the list: given, the row has a button that does (the player's own orders, in OrderMenu). */
  onremove?: () => void;
}
