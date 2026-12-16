<!--
  A title's text, on a screen with nothing that hovers, where a title never shows: a tap on what
  carries one (a run's dots, a strip's notes, a chord's chip) opens it in a tip under it, placed as
  a legend's popover is (see legend.ts). The next touch anywhere closes it. A control keeps its tap
  for itself, and a finger that scrolls opens nothing (the browser cancels its pointer). It's a
  manual popover: an auto one is light-dismissed by the very pointerup that opens it.
-->
<script lang="ts">
  import { flushSync } from 'svelte';
  import { placePopover } from '../legend/legend.ts';

  const CONTROLS = 'a, button, input, label, select, summary, textarea, [role=button]';

  let tip: HTMLDivElement;
  let text = $state('');

  function onpointerdown() {
    if (tip.matches(':popover-open')) tip.hidePopover();
  }

  function onpointerup(event: PointerEvent) {
    if (event.pointerType === 'mouse' || !matchMedia('(hover: none)').matches || !(event.target instanceof Element)) return;
    const owner = event.target.closest('[title]');
    const title = owner?.getAttribute('title');
    if (!owner || !title || owner.closest(CONTROLS)) return;
    flushSync(() => (text = title)); // measured with its text in it
    tip.showPopover();
    const screen = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
    const spot = placePopover(owner.getBoundingClientRect(), { width: tip.offsetWidth, height: tip.offsetHeight }, screen);
    tip.style.top = `${spot.top + scrollY}px`;
    tip.style.left = `${spot.left + scrollX}px`;
  }
</script>

<svelte:document {onpointerdown} {onpointerup} />

<div class="legend-pop tap-tip" id="tapTip" popover="manual" role="tooltip" bind:this={tip}>{text}</div>
