<!--
  A legend: the Legend button, and the popover it opens next to it, saying what each mark it
  explains means (see LegendGroup) and, from the children, anything more. The popover is in the
  top layer, so no card clips it, and it's kept on screen (see legend.ts). A click elsewhere closes
  it, and so does Escape, which gives the button back its focus.

  Given `info`, it's an explainer instead: a small i button, named that, whose popover holds only
  the children, a sentence or two on what the thing beside it does.
-->
<script lang="ts">
  import Icon from '../icon/Icon.svelte';
  import { placePopover } from './legend.ts';
  import Button from '../button/Button.svelte';
  import type { Snippet } from 'svelte';
  import type { LegendGroup } from './legend.types.ts';

  interface Props {
    /** The button's; the popover's is this with Popover after it. */
    id: string;
    groups?: LegendGroup[];
    /** An explainer's name, read out for its i button, which stands in place of Legend. */
    info?: string;
    /** A note under the groups. */
    children?: Snippet;
  }

  let { id, groups = [], info, children }: Props = $props();

  let button = $state<HTMLElement>(); // bound by Button
  let popover: HTMLDivElement;
  let open = $state(false);

  // Measured at its own size, then placed in the page's coordinates: the top layer places an
  // absolutely positioned box from the page's top left, so it scrolls with the button.
  function place() {
    if (!button) return;
    popover.style.maxHeight = '';
    const screen = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
    const spot = placePopover(button.getBoundingClientRect(), { width: popover.offsetWidth, height: popover.offsetHeight }, screen);
    popover.style.top = `${spot.top + scrollY}px`;
    popover.style.left = `${spot.left + scrollX}px`;
    popover.style.maxHeight = `${spot.maxHeight}px`;
  }

  // Shown once this returns: placed before it's first drawn.
  function onbeforetoggle(event: ToggleEvent) {
    open = event.newState === 'open';
    if (open) requestAnimationFrame(place);
  }

  function onkeydown(event: KeyboardEvent) {
    if (open && event.key === 'Escape') button?.focus();
  }
</script>

<svelte:window
  {onkeydown}
  onresize={() => {
    if (open) place();
  }}
/>

<Button
  variant="ghost"
  small
  class={info ? 'info-btn' : 'legend-btn'}
  {id}
  popovertarget="{id}Popover"
  aria-label={info}
  aria-expanded={open}
  aria-controls="{id}Popover"
  bind:element={button}
>
  {#if info}
    <Icon name="info" />
  {:else}
    <svg class="legend-icon" viewBox="0 0 14 14" aria-hidden="true"
      ><rect class="good" x="0" y="1" width="4" height="4" /><rect class="accent" x="0" y="9" width="4" height="4" /><path d="M7 3h7M7 11h7" /></svg
    >Legend
  {/if}
</Button>
<div class={['legend-pop', info && 'info-pop']} id="{id}Popover" popover="auto" bind:this={popover} {onbeforetoggle}>
  {#each groups as group (group.label)}
    <div>
      {#if groups.length > 1}<p class="legend-label" aria-hidden="true">{group.label}</p>{/if}
      <ul class="key-row" aria-label={group.label}>
        {#each group.items as item (item.text)}
          <li><span class="key-swatch {item.swatch}" aria-hidden="true">{#if item.icon}<Icon name={item.icon} />{:else}{item.digit ?? ''}{/if}</span>{item.text}</li>
        {/each}
      </ul>
    </div>
  {/each}
  {#if children}<p class="legend-note">{@render children()}</p>{/if}
</div>
