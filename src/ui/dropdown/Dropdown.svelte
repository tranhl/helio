<!--
  The app's dropdown, in place of a select: a button naming the value picked, and the list it
  opens (in the top layer, so no card or dialog clips it, placed as a legend's popover is, see
  legend.ts), the row picked marked. Rows may come under headings, as a select's optgroups, and a
  row that can be taken off the list has a button that does (see DropdownOption). Up and down move
  through the list, Home and End to its ends, right and left between a row and its remove button,
  Enter picks, and Escape closes it, giving the button its focus back.
-->
<script lang="ts" generics="T">
  import { flushSync } from 'svelte';
  import { placePopover } from '../legend/legend.ts';
  import Icon from '../icon/Icon.svelte';
  import type { DropdownOption } from './dropdown.types.ts';

  interface Props {
    /** The button's; the list's is this with List after it. */
    id: string;
    /** The id of what names it. */
    labelledby: string;
    /** The value picked. */
    value: T;
    options: DropdownOption<T>[];
    /** The words on the button, where they aren't the picked row's (OrderMenu's, for an order played that isn't on its list). */
    text?: string;
    disabled?: boolean;
    /** Another row picked: as a select's change, picking the row already picked does nothing, unless `repick`. */
    onpick: (value: T) => void;
    /** The row already picked, picked again, is picked too (a Drills panel's, which puts its exercise on the stage). */
    repick?: boolean;
  }

  let { id, labelledby, value, options, text, disabled = false, onpick, repick = false }: Props = $props();

  const shown = $derived(text ?? options.find((option) => option.value === value)?.label);

  // The rows under each heading in a list of their own: the rows under none, one list.
  const groups = $derived.by(() => {
    const all: { label?: string; options: DropdownOption<T>[] }[] = [];
    for (const option of options) {
      const last = all.at(-1);
      if (last && last.label === option.group) last.options.push(option);
      else all.push({ label: option.group, options: [option] });
    }
    return all;
  });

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

  // Opened, it's placed before it's drawn, and the row picked has the focus.
  function onbeforetoggle(event: ToggleEvent) {
    open = event.newState === 'open';
    if (open)
      requestAnimationFrame(() => {
        place();
        (list.querySelector<HTMLButtonElement>('.dropdown-pick[aria-pressed="true"]') ?? list.querySelector('button'))?.focus();
      });
  }

  function close() {
    if (list.matches(':popover-open')) list.hidePopover();
    button.focus();
  }

  function pick(option: DropdownOption<T>) {
    close();
    if (option.value !== value || repick) onpick(option.value);
  }

  // The list stays open, the focus on the row that takes the removed one's place.
  function remove(option: DropdownOption<T>) {
    const row = options.indexOf(option);
    flushSync(() => option.onremove?.());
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
    const sides: Partial<Record<string, string>> = { ArrowRight: '.dropdown-remove', ArrowLeft: '.dropdown-pick' };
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
  class="dropdown-btn"
  {id}
  aria-labelledby="{labelledby} {id}"
  aria-expanded={open}
  aria-controls="{id}List"
  popovertarget="{id}List"
  {disabled}
  bind:this={button}
  onkeydown={onButtonKey}
>
  <span>{shown}</span>
  <svg class="chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg>
</button>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="dropdown-list" id="{id}List" popover="auto" bind:this={list} {onbeforetoggle} onkeydown={onListKey}>
  {#each groups as group, g (g)}
    {#if group.label}<p class="dropdown-group" aria-hidden="true">{group.label}</p>{/if}
    <ul aria-label={group.label} aria-labelledby={group.label ? undefined : labelledby}>
      {#each group.options as option (option.value)}
        <li>
          <button type="button" class="dropdown-pick" tabindex="-1" aria-pressed={option.value === value} onclick={() => pick(option)}>{option.label}</button>
          {#if option.onremove}
            <button type="button" class="dropdown-remove" tabindex="-1" aria-label="Remove {option.label}" onclick={() => remove(option)}
              ><Icon name="cross" /></button
            >
          {/if}
        </li>
      {/each}
    </ul>
  {/each}
</div>
