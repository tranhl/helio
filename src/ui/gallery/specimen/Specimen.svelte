<!--
  One example in the gallery: a component, or a class, in one state, with what it shows under it.
  `component` names the library's components in it (gallery's test finds each one by it).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    label: string;
    component?: string;
    wide?: boolean;
    children: Snippet;
  }

  let { label, component, wide = false, children }: Props = $props();
</script>

<figure class={['specimen', { wide }]} data-component={component}>
  <div class="specimen-body">{@render children()}</div>
  <figcaption class="note">{label}</figcaption>
</figure>
