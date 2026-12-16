<!-- Column chart of a figure over recent runs, a column a run; hover or focus a column for its details. -->
<script lang="ts">
  import { tick } from 'svelte';
  import type { TrendColumn } from './trend-chart.types.ts';

  interface Props {
    /** The figure's id; its plot's and its tip's start with it. */
    id: string;
    caption: string;
    /** The axis labels, top to bottom. */
    axis: string[];
    /** Oldest first; the chart shows once there are two. */
    columns: TrendColumn[];
  }

  let { id, caption, axis, columns }: Props = $props();

  let figure: HTMLElement;
  let tipEl: HTMLDivElement;
  let tip = $state<(TrendColumn & { left: number; top: number }) | null>(null); // for the column hovered or focused

  async function showTip(event: { currentTarget: HTMLElement }, column: TrendColumn) {
    const col = event.currentTarget;
    tip = { ...column, left: 0, top: 0 };
    // Place it once it has its size: just above the column, inside the figure.
    await tick();
    const box = figure.getBoundingClientRect();
    const rect = col.getBoundingClientRect();
    const half = tipEl.offsetWidth / 2;
    const centre = rect.left + rect.width / 2 - box.left;
    tip = {
      ...tip,
      left: Math.min(box.width - half, Math.max(half, centre)),
      top: rect.top - box.top + (1 - column.height) * rect.height - 6,
    };
  }

  // A new set of columns hides the tip.
  $effect(() => {
    void columns;
    tip = null;
  });
</script>

<figure class="trend" {id} hidden={columns.length < 2} bind:this={figure}>
  <figcaption class="sub-head">{caption}</figcaption>
  <div class="trend-plot" id="{id}Plot">
    {#if columns.length >= 2}
      <div class="trend-chart">
        <div class="trend-axis" aria-hidden="true">{#each axis as label, i (i)}<span>{label}</span>{/each}</div>
        <div class="trend-area">
          <div class="trend-grid" aria-hidden="true">{#each axis as _, i (i)}<span></span>{/each}</div>
          <div class="trend-cols">
            {#each columns as column, i (i)}
              <button
                type="button"
                class="trend-col"
                style:--v={column.height.toFixed(3)}
                aria-label="{column.value} {column.label}, {column.facts.join(', ')}"
                onpointerenter={(e) => showTip(e, column)}
                onfocus={(e) => showTip(e, column)}
                onpointerleave={() => (tip = null)}
                onblur={() => (tip = null)}
              >
                <span class="trend-bar"></span>
                {#if i === columns.length - 1}
                  <!-- Label only the latest run; the axis and the tooltip carry the rest. -->
                  <span class="trend-label">{column.value}</span>
                {/if}
              </button>
            {/each}
          </div>
        </div>
      </div>
    {/if}
  </div>
  <div
    class="trend-tip"
    id="{id}Tip"
    role="status"
    hidden={!tip}
    bind:this={tipEl}
    style:left={tip ? `${tip.left}px` : undefined}
    style:top={tip ? `${tip.top}px` : undefined}
  >
    {#if tip}<span class="facts"
        ><span><strong>{tip.value}</strong> {tip.label}</span>{#each tip.facts as fact, i (i)}{' '}<span>{fact}</span>{/each}</span
      >{/if}
  </div>
</figure>
