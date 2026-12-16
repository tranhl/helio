/**
 * A column of the trend chart (see TrendChart.svelte): a run's figure as shown ("1.4 s") and
 * what it counts ("per change"), its height (0 to 1 of the axis), and the facts that follow
 * the figure in its tip.
 */
export interface TrendColumn {
  value: string;
  label: string;
  height: number;
  facts: string[];
}
