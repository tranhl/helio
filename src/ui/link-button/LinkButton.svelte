<!--
  A button drawn as a quiet text link (see link.css), for a small thing beside a heading or a line:
  All or Clear for a group of chords, Reset, Skip intro.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  interface Props extends HTMLButtonAttributes {
    children: Snippet;
  }

  let { class: className, children, ...attrs }: Props = $props();
</script>

<button type="button" class={['link', className]} {...attrs}>{@render children()}</button>
