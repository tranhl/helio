<!--
  The pattern editor's Order, a dropdown (see Dropdown.svelte) naming the order played: the common
  orders; the player's own, each with a button that takes it off the list; then Custom…, which
  starts an order entered on the dots (see PatternPanel).
-->
<script lang="ts">
  import { COMMON_ORDERS } from '../../../../today/exercises.ts';
  import Dropdown from '../../../../ui/dropdown/Dropdown.svelte';
  import type { DropdownOption } from '../../../../ui/dropdown/dropdown.types.ts';
  import type { FingerOrder } from '../../../../today/today.types.ts';

  interface Props {
    /** The button's; the list's is this with List after it. */
    id: string;
    /** The id of what names it. */
    labelledby: string;
    /** The order played, or null while one is entered on the dots. */
    value: FingerOrder | null;
    /** The player's own orders. */
    saved: FingerOrder[];
    disabled: boolean;
    onpick: (order: FingerOrder) => void;
    oncustom: () => void;
    onremove: (order: FingerOrder) => void;
  }

  let { id, labelledby, value, saved, disabled, onpick, oncustom, onremove }: Props = $props();

  const spaced = (order: FingerOrder) => [...order].join(' ');

  // Custom… is the row with no order.
  const options: DropdownOption<FingerOrder | null>[] = $derived([
    ...COMMON_ORDERS.map((order) => ({ value: order, label: spaced(order) })),
    ...saved.map((order) => ({ value: order, label: spaced(order), onremove: () => onremove(order) })),
    { value: null, label: 'Custom…' },
  ]);
</script>

<!-- The order already played, picked again, is picked too: it puts the spider walk on the stage. -->
<Dropdown {id} {labelledby} {value} {options} text={value ? spaced(value) : 'Custom…'} {disabled} repick onpick={(order) => (order ? onpick(order) : oncustom())} />
