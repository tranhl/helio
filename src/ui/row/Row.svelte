<!--
  A control beside its label (.row, see controls.css), as Settings and the tuner lay them out: the
  label's words in a column of their own at the left, the control, the children, taking the rest.
  On a phone the label goes over it. The control is named by the label: give it aria-labelledby={labelId}.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    label: string;
    labelId?: string;
    children: Snippet;
  }

  let { label, labelId, children }: Props = $props();
</script>

<div class="row">
  <span class="row-label" id={labelId}>{label}</span>
  {@render children()}
</div>
