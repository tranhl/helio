<!--
  A word or two in a small box, in capitals (see badge.css): the microphone's state, the panel on
  the stage, today's rung. `on` fills it in the good colour: the microphone listening.
  Mind the capitals: a chord's name in a badge would read as another chord, Em as EM.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    on?: boolean;
    id?: string;
    children: Snippet;
  }

  let { on = false, id, children }: Props = $props();
</script>

<span class={['badge', { on }]} {id}>{@render children()}</span>
