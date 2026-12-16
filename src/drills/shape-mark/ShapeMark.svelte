<!-- A walk's shape, drawn small: a dot for each finger (a column each) on its string (a row each, the lowest at the bottom). -->
<script lang="ts">
  import { FINGERS } from '../../today/exercises.ts';
  import type { SpiderShape } from '../../today/today.types.ts';

  interface Props {
    strings: SpiderShape;
  }

  let { strings }: Props = $props();
</script>

<span class="shape-mark" aria-hidden="true"
  >{#each [3, 2, 1, 0] as string (string)}{#each FINGERS as finger (finger)}<span class:on={strings[finger - 1] === string}></span>{/each}{/each}</span
>
