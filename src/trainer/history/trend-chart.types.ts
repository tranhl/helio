/** A column of the trend chart (see TrendChart.svelte): a run's figure as shown, its height (0 to 1 of the axis), and what follows the figure in its tip. */
export interface TrendColumn {
  value: string;
  height: number;
  detail: string;
}
