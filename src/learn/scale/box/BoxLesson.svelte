<!--
  Lessons 2 to 4 of the major scale, a box at a time (see box-drill.svelte.ts): the box and
  where each finger goes (FingeringPart), then the box played up and back down while the app
  follows (RunPart). Lesson 4 opens with the map of all five.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { boxDrill as drill } from './box-drill.svelte.ts';
  import LessonBar from '../../lesson-bar/LessonBar.svelte';
  import NeckMap from './neck-map/NeckMap.svelte';
  import LessonBack from '../../lesson-back/LessonBack.svelte';
  import FingeringPart from './fingering-part/FingeringPart.svelte';
  import RunPart from './run-part/RunPart.svelte';
  import type { BoxLessonId } from './box-drill.types.ts';

  onMount(() => scrollTo(0, 0));

  const LESSONS: Record<BoxLessonId, { no: number; title: string; lede: string; next: { href: string; label: string } }> = {
    'scale-box-1': {
      no: 2,
      title: 'Box 1',
      lede: 'The box you built in lesson 1. Play it up and back down while the app follows every note.',
      next: { href: '#learn/scale-box-2', label: 'Next: Box 2' },
    },
    'scale-box-2': {
      no: 3,
      title: 'Box 2',
      lede: 'The next box up the neck, toward the guitar’s body. Its bottom two frets, 4 and 5, are box 1’s top two, so you already know some of its notes.',
      next: { href: '#learn/scale-boxes-3-5', label: 'Next: Boxes 3 to 5' },
    },
    'scale-boxes-3-5': {
      no: 4,
      title: 'Boxes 3 to 5',
      lede: 'You know boxes 1 and 2. Boxes 3, 4 and 5 carry on up the neck, and each one starts where the last one ends: neighbours share a fret or two. Together the five cover every fret.',
      next: { href: '#learn/scale-climb', label: 'Next: Climb the neck' },
    },
  };
  const lesson = $derived(LESSONS[drill.lesson]);
</script>

<div class="learn-head">
  <LessonBack href="#learn/major-scale" />
  <div class="kicker ends"><span>Lesson {lesson.no}</span> <span class="facts"><span>G major</span> <span>up and back down</span></span></div>
  <h1 class="learn-title small">{lesson.title}</h1>
  <p class="learn-lede">{lesson.lede}</p>
</div>

{#if drill.lesson === 'scale-boxes-3-5'}
  <section class="lesson-part scale-part" aria-labelledby="mapTitle">
    <div class="part-text">
      <h2 id="mapTitle">Five boxes, one neck</h2>
      <p>
        Slide your hand a fret at a time and most places leave gaps in the scale. Five places don't, with at most one fret to stretch to, and each overlaps
        the next so you can move between them. After box 5 the pattern starts again at box 1, an octave up: twelve frets higher, where every note comes back.
        Pick another key above the map and the five boxes keep their shapes and their order, just slid along the neck. Other teachers may call them the five
        positions, and number them differently; here, box 1 is always the one with the root under your middle finger on the low E string.
      </p>
    </div>
    <NeckMap known={[1, 2]} />
  </section>
{/if}

<FingeringPart />

<RunPart onward={lesson.next} />

<LessonBar heard={drill.heard ?? 'Play the circled note.'} />
