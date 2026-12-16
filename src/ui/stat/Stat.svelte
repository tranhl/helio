<!--
  A figure and what it counts, in a box (see stat.css): a score card's, or a history's totals. A
  hero stat is a run's result, bigger, and may carry a note in its label, on a line of its own,
  and a delta under it. The figure's id reads it.
-->
<script lang="ts">
  import type { StatDelta } from './stat.types.ts';

  interface Props {
    value: string | number;
    label: string;
    id?: string;
    hero?: boolean;
    note?: string;
    delta?: StatDelta | null;
  }

  let { value, label, id, hero = false, note, delta }: Props = $props();
</script>

<div class={hero ? 'hero-stat' : 'stat'}>
  <span class={hero ? 'hero-value' : 'stat-value'} {id}>{value}</span><span class={hero ? 'hero-label' : 'stat-label'}
    >{label}{#if note}{' '}<span class="note">{note}</span>{/if}</span
  >{#if delta}<span class={['hero-delta', delta.good && 'good']}>{delta.text}</span>{/if}
</div>
