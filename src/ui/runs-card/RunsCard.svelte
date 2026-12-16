<!--
  A History card's frame (see runs-card.css): the heading and, at its right while `actions` holds,
  the legend for the card's runs with Export and Clear; "No runs yet." until `runs` holds, then
  the card's body: its totals, its trend, its recent runs.
-->
<script lang="ts">
  import Button from '../button/Button.svelte';
  import Card from '../card/Card.svelte';
  import type { Snippet } from 'svelte';
  import type { RunsCardIds } from './runs-card.types.ts';

  interface Props {
    ids: RunsCardIds;
    /** Whether there are runs to show. */
    runs: boolean;
    /** Whether the legend, Export and Clear show: with runs, unless the card keeps more than runs. */
    actions?: boolean;
    legend: Snippet;
    onexport: () => void;
    onclear: () => void;
    class?: string;
    children: Snippet;
  }

  let { ids, runs, actions = runs, legend, onexport, onclear, class: className, children }: Props = $props();
</script>

<Card class={['runs-card', className]} aria-labelledby={ids.heading}>
  {#snippet head()}
    <h2 id={ids.heading}>History</h2>
    <div class="card-actions" id={ids.actions} hidden={!actions}>
      {@render legend()}
      <Button variant="ghost" small id={ids.export} onclick={onexport}>Export</Button>
      <Button variant="ghost" small id={ids.clear} onclick={onclear}>Clear</Button>
    </div>
  {/snippet}
  <p class="hint" id={ids.empty} hidden={runs}>No runs yet.</p>
  <div class="runs-body" id={ids.body} hidden={!runs}>
    {@render children()}
  </div>
</Card>
