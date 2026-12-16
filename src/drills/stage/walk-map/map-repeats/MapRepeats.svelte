<!--
  A run's times through, a row over its map (WalkMap), which maps the one at the line: each time
  through a stretch of thin marks, a mark a group, coloured as the map's are once every note of
  the group is graded, so how each time went shows at a glance; the time at the line ringed, and
  the group at the line marked. WalkMap brings the group whose mark is pressed, or slid along, to
  the line.
-->
<script lang="ts">
  import { groupGrade } from '../../../drills.ts';
  import type { NoteGrade } from '../../../../today/timing.types.ts';
  import type { StageRun } from '../../../../today/today.types.ts';

  interface Props {
    run: StageRun;
    /** Each note's grade, by its place in the run; none for a note not graded yet. */
    grades: readonly (NoteGrade | '')[];
    /** The group at the strip's line. */
    group: number;
  }

  let { run, grades, group }: Props = $props();

  const at = $derived(run.passes[run.groups[group].notes[0].pass].repeat);
</script>

<span class="map-repeats" aria-hidden="true">
  {#each run.repeats as repeat (repeat.i)}
    {@const groups = repeat.passes.flatMap((pass) => pass.groups)}
    <span class="map-repeat" class:on={repeat.i === at} style:flex-grow={groups.length}
      >{#each groups as { i, notes } (i)}<i class={['map-sliver', groupGrade(notes, grades)]} class:now={i === group} data-group={i}></i>{/each}</span
    >
  {/each}
</span>
