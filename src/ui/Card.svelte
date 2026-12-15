<!--
  A card (see cards.css): a section on the surface in a frame, its h2 marked with a square (see
  base.css). `head` is its first line: the heading at the left, what acts on the card at the right.
  A hero is each view's main card, in a bone frame with a hard yellow shadow. `element` is the
  section, to scroll to or measure.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';

  interface Props extends HTMLAttributes<HTMLElement> {
    hero?: boolean;
    head?: Snippet;
    element?: HTMLElement;
    children: Snippet;
  }

  let { hero = false, head, element = $bindable(), class: className, children, ...attrs }: Props = $props();
</script>

<section {...attrs} class={['card', hero && 'hero', className]} bind:this={element}>
  {#if head}<div class="card-head">{@render head()}</div>{/if}
  {@render children()}
</section>
