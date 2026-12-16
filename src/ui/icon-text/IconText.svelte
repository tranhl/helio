<!--
  A line of text with the icons it names in braces drawn in their place (see iconRuns): "Try
  again from {gear} Settings." Each icon keeps to the line of the word after it.
-->
<script lang="ts">
  import { iconRuns } from '../icon/icons.ts';
  import Icon from '../icon/Icon.svelte';

  let { text }: { text: string } = $props();
</script>

{#each iconRuns(text) as run, i (i)}{#if 'icon' in run}<span class="icon-word"><Icon name={run.icon} />{run.word}</span>{:else}{run.text}{/if}{/each}
