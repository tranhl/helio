<!--
  A card beside the stage that folds away to its head (the title, and a count or what it plays).
  `open` binds the fold. The app's panels keep theirs in Settings, so each stays as it was left
  (see settings/saved-panel/SavedPanel.svelte); the gallery's keeps its own.
-->
<script lang="ts">
  import FoldChevron from '../fold-chevron/FoldChevron.svelte';
  import type { Snippet } from 'svelte';

  interface Props {
    /** What the panel holds, as its data-panel. */
    panel: string;
    open?: boolean;
    head: Snippet;
    children: Snippet;
    class?: string;
  }

  let { panel, open = $bindable(true), head, children, class: className = '' }: Props = $props();
</script>

<details class="card side-panel {className}" data-panel={panel} bind:open>
  <summary class="card-head">
    {@render head()}
    <FoldChevron />
  </summary>
  <div class="side-panel-body">
    {@render children()}
  </div>
</details>
