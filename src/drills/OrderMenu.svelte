<!--
  The pattern editor's Order: a button naming the order played, and the list it opens (in the top
  layer, placed as a legend's popover is, see legend.ts): the common orders; the player's own, each
  with a button that takes it off the list; then Custom…, which starts an order entered on the
  dots (see PatternPanel). Up and down move through the list, right and left between an order and
  its remove button, Enter picks, and Escape closes it, giving the button its focus back.
-->
<script lang="ts">
  import { flushSync } from 'svelte';
  import { COMMON_ORDERS } from '../today/exercises.ts';
  import { placePopover } from '../common/legend.ts';
  import Icon from '../common/Icon.svelte';
  import type { FingerOrder } from '../today/today.types.ts';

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

  let button: HTMLButtonElement;
  let list: HTMLDivElement;
  let open = $state(false);

  // At least as wide as the button, under it (over it, without the room), in the page's coordinates.
  function place() {
    list.style.maxHeight = '';
    list.style.minWidth = `${button.offsetWidth}px`;
    const screen = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
    const spot = placePopover(button.getBoundingClientRect(), { width: list.offsetWidth, height: list.offsetHeight }, screen);
    list.style.top = `${spot.top + scrollY}px`;
    list.style.left = `${spot.left + scrollX}px`;
    list.style.maxHeight = `${spot.maxHeight}px`;
  }

  const rows = () => [...list.querySelectorAll('li')];

  // Opened, it's placed before it's drawn, and the order picked has the focus.
  function onbeforetoggle(event: ToggleEvent) {
    open = event.newState === 'open';
    if (open)
      requestAnimationFrame(() => {
        place();
        (list.querySelector<HTMLButtonElement>('.order-pick[aria-pressed="true"]') ?? list.querySelector('button'))?.focus();
      });
  }

  function close() {
    if (list.matches(':popover-open')) list.hidePopover();
    button.focus();
  }

  function pick(order: FingerOrder) {
    close();
    onpick(order);
  }

  // The list stays open, the focus on the row that takes the removed one's place.
  function remove(order: FingerOrder, row: number) {
    flushSync(() => onremove(order));
    place();
    rows()[row]?.querySelector('button')?.focus();
  }

  function onButtonKey(event: KeyboardEvent) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (!open) list.showPopover();
  }

  function onListKey(event: KeyboardEvent) {
    event.stopPropagation(); // the view's own keys don't apply in the list
    if (event.key === 'Escape') {
      event.preventDefault();
      return close();
    }
    if (event.key === 'Tab') return list.hidePopover(); // and the focus moves on
    const all = rows();
    const row = document.activeElement?.closest('li') ?? null;
    const at = row ? all.indexOf(row) : -1;
    const moves: Partial<Record<string, number>> = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 };
    const sides: Partial<Record<string, string>> = { ArrowRight: '.order-remove', ArrowLeft: '.order-pick' };
    const to = moves[event.key];
    const side = sides[event.key];
    const target = to !== undefined ? all[(to + all.length) % all.length].querySelector('button') : side ? row?.querySelector<HTMLButtonElement>(side) : null;
    if (!target) return; // Enter and Space press the button
    event.preventDefault();
    target.focus();
  }
</script>

<svelte:window
  onresize={() => {
    if (open) place();
  }}
/>

<button
  type="button"
  class="order-btn"
  {id}
  aria-labelledby="{labelledby} {id}"
  aria-expanded={open}
  aria-controls="{id}List"
  popovertarget="{id}List"
  {disabled}
  bind:this={button}
  onkeydown={onButtonKey}
>
  <span>{value ? spaced(value) : 'Custom…'}</span>
  <svg class="chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg>
</button>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="order-list" id="{id}List" popover="auto" bind:this={list} {onbeforetoggle} onkeydown={onListKey}>
  <ul aria-labelledby={labelledby}>
    {#each COMMON_ORDERS as order (order)}
      <li><button type="button" class="order-pick" tabindex="-1" aria-pressed={order === value} onclick={() => pick(order)}>{spaced(order)}</button></li>
    {/each}
    {#each saved as order, i (order)}
      <li>
        <button type="button" class="order-pick" tabindex="-1" aria-pressed={order === value} onclick={() => pick(order)}>{spaced(order)}</button>
        <button type="button" class="order-remove" tabindex="-1" aria-label="Remove {spaced(order)}" onclick={() => remove(order, COMMON_ORDERS.length + i)}
          ><Icon name="cross" /></button
        >
      </li>
    {/each}
    <li>
      <button
        type="button"
        class="order-pick"
        tabindex="-1"
        aria-pressed={value === null}
        onclick={() => {
          close();
          oncustom();
        }}>Custom…</button
      >
    </li>
  </ul>
</div>
