<!--
  A control under its label (.control, see controls.css): the label's words, small and in capitals,
  and the control, the children, under them. The control is named by the label: give it
  aria-labelledby={labelId}. A note, quieter, can sit at the label's far end (see .ends and .note).
  Mind the capitals: a chord's name in a label would read as another chord, Em as EM.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ClassValue } from 'svelte/elements';

  interface Props {
    label: string;
    labelId?: string;
    note?: Snippet;
    id?: string;
    class?: ClassValue;
    hidden?: boolean;
    children: Snippet;
  }

  let { label, labelId, note, id, class: className, hidden, children }: Props = $props();
</script>

<div class={['control', className]} {id} {hidden}>
  {#if note}
    <span class="field-label ends" id={labelId}><span>{label}</span> {@render note()}</span>
  {:else}
    <span class="field-label" id={labelId}>{label}</span>
  {/if}
  {@render children()}
</div>
