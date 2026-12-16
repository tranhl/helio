<!--
  Drills' Scale panel, beside the stage (see DrillsView), under the Spider walk's: the key and
  the pattern it's played in, a list each, side by side; then the box, every one of the five
  open, and the lesson that teaches it, to revisit or go to. The boxes are listed as they lie on
  the neck in the key, the lowest first, each with its frets: a box's number is its fingering,
  the same in every key, so in C they read 4, 5, 1, 2, 3. As in the Spider walk's panel,
  pressing anything here, the pick it already has too, puts the scale on the stage; off the
  stage, its head says what it would play and its box is outlined.
-->
<script lang="ts">
  import { drills } from '../drills.svelte.ts';
  import { DRILL_KEYS, SCALE_PATTERN_WORDS } from '../drills.ts';
  import { today } from '../../today/today.svelte.ts';
  import { BOX_LESSONS } from '../../learn/scale/box/box-drill.svelte.ts';
  import { LESSONS } from '../../learn/lessons.ts';
  import { boxesIn, spanOf } from '../../learn/scale/scale.ts';
  import { SCALE_PATTERN_NAMES, SCALE_PATTERNS } from '../../today/exercises.ts';
  import Check from '../../ui/check/Check.svelte';
  import Dropdown from '../../ui/dropdown/Dropdown.svelte';
  import Segmented from '../../ui/segmented/Segmented.svelte';
  import SavedPanel from '../../settings/saved-panel/SavedPanel.svelte';
  import Field from '../../ui/field/Field.svelte';
  import Badge from '../../ui/badge/Badge.svelte';
  import type { BoxLessonId } from '../../learn/scale/box/box-drill.types.ts';

  const scale = $derived(drills.picks.scale);
  const onStage = $derived(drills.picks.playing === 'scale');
  const running = $derived(drills.runner.running);
  const learned = $derived(today.learned.boxes.includes(scale.box));

  /** The lesson that teaches the box picked, and its number on the path, which its name in the top bar starts with ("3 Box 2"). */
  const lesson = $derived.by(() => {
    const id = (Object.keys(BOX_LESSONS) as BoxLessonId[]).find((lesson) => BOX_LESSONS[lesson].includes(scale.box))!;
    return { id, no: parseInt(LESSONS[id].crumb, 10) };
  });

  /** The key's boxes up the neck, each a choice: its number, its frets under it, and both said whole. */
  const boxes = $derived(
    boxesIn(scale.key).map((box) => {
      const { lo, hi } = spanOf(box);
      return { value: box.number, label: String(box.number), note: `${lo}–${hi}`, ariaLabel: `Box ${box.number}, frets ${lo} to ${hi}` };
    }),
  );

  const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
</script>

<SavedPanel panel="scale" class="drills-panel {onStage ? 'on-stage' : 'idle'}">
  {#snippet head()}
    <h2 id="drillsScaleHeading">Scale</h2>
    {#if onStage}
      <Badge id="drillsScaleState">On the stage</Badge>
    {:else}
      <span class="hint" id="drillsScaleState">Box {scale.box} {SCALE_PATTERN_NAMES[scale.pattern]}</span>
    {/if}
  {/snippet}
  <div class="control-pair">
    <Field label="Key" labelId="drillsKeyLabel">
      <Dropdown
        id="drillsKey"
        labelledby="drillsKeyLabel"
        value={scale.key.name}
        options={DRILL_KEYS.map((key) => ({ value: key.name, label: `${key.name} major` }))}
        disabled={running}
        repick
        onpick={(name) => drills.pickScale({ key: DRILL_KEYS.find((key) => key.name === name) ?? scale.key })}
      />
    </Field>
    <Field label="Pattern" labelId="drillsScalePatternLabel">
      <Dropdown
        id="drillsScalePattern"
        labelledby="drillsScalePatternLabel"
        value={scale.pattern}
        options={SCALE_PATTERNS.map((pattern) => ({ value: pattern, label: capital(SCALE_PATTERN_WORDS[pattern]) }))}
        disabled={running}
        repick
        onpick={(pattern) => drills.pickScale({ pattern })}
      />
    </Field>
  </div>
  <Field label="Box" labelId="drillsBoxLabel">
    {#snippet note()}<span class="note" id="drillsBoxNote">frets, lowest first</span>{/snippet}
    <Segmented
      id="drillsBox"
      aria-labelledby="drillsBoxLabel"
      options={boxes}
      value={scale.box}
      disabled={running}
      onpick={(box) => drills.pickScale({ box })}
    />
    <!-- Every box is open: the lesson that teaches it is a link away, to revisit once it's learned. -->
    <p class="note drills-lesson" id="drillsBoxLesson">
      {#if learned}<Check /><span>Learned in lesson {lesson.no}</span> <a href="#learn/{lesson.id}">Revisit</a>{:else}<span
          >Taught in lesson {lesson.no}</span
        > <a href="#learn/{lesson.id}">Go to lesson</a>{/if}
    </p>
  </Field>
</SavedPanel>
