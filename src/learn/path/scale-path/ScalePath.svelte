<!--
  The major scale path: two lessons to start with (StartCard), then the boxes one by one, the
  climb and any key; the neck in G, filled in as the boxes are learned (YourNeck); and why it's
  worth it.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { anyKey, ROUND, SCALE_ANY_KEY } from '../../scale/any-key/any-key.svelte.ts';
  import { BOX_LESSONS, boxDrill, CLEAN_RUNS } from '../../scale/box/box-drill.svelte.ts';
  import { CLIMB, SCALE_CLIMB } from '../../scale/climb/climb.svelte.ts';
  import { formatClock } from '../../../common/format.ts';
  import { progress } from '../../learn.svelte.ts';
  import { SCALE_BASICS } from '../../scale/basics/scale-basics.svelte.ts';
  import { SCALE_HAND } from '../../scale/hand/scale-hand.svelte.ts';
  import LessonCards from '../lesson-cards/LessonCards.svelte';
  import PathTabs from '../tabs/PathTabs.svelte';
  import StartCard from '../start-card/StartCard.svelte';
  import YourNeck from './your-neck/YourNeck.svelte';
  import type { BoxLessonId } from '../../scale/box/box-drill.types.ts';
  import type { LessonId } from '../../learn.types.ts';
  import type { PathLesson } from '../path.types.ts';

  const ORDER: LessonId[] = [SCALE_BASICS, SCALE_HAND, 'scale-box-1', 'scale-box-2', 'scale-boxes-3-5', SCALE_CLIMB, SCALE_ANY_KEY];
  const next = $derived(ORDER.find((id) => !progress.isDone(id)));

  /** Lessons 0 and 1, to start with. */
  const STARTS: { id: LessonId; no: number; key: string; title: string; text: string }[] = [
    {
      id: SCALE_BASICS,
      no: 0,
      key: 'scaleBasics',
      title: 'Start here: what a scale is',
      text: 'Hear do-re-mi, and the steps it’s made of, on one string. With your guitar, about 5 minutes.',
    },
    {
      id: SCALE_HAND,
      no: 1,
      key: 'scaleHand',
      title: 'Then: the scale under one hand',
      text: 'The same notes are in more than one place. Build a box one note at a time, then slide your hand and find the other four.',
    },
  ];

  /** A box lesson's card: its clean runs, out of CLEAN_RUNS a box. */
  function boxCard(id: BoxLessonId, key: string, title: string, text: string): PathLesson {
    const boxes = BOX_LESSONS[id];
    const runs = boxes.reduce((sum, box) => sum + Math.min(CLEAN_RUNS, boxDrill.cleanRuns(box)), 0);
    return { id, key, title, text, share: runs / (CLEAN_RUNS * boxes.length), meta: `${runs} of ${CLEAN_RUNS * boxes.length} clean runs`, started: runs > 0 };
  }

  const lessons: PathLesson[] = $derived([
    boxCard('scale-box-1', 'box1', 'Box 1', 'Play it up and back down while the app follows every note. Index finger on fret 2, no stretches.'),
    boxCard('scale-box-2', 'box2', 'Box 2', 'One step up the neck. Its lowest notes are box 1’s highest, so you already know some of it.'),
    boxCard('scale-boxes-3-5', 'boxes35', 'Boxes 3 to 5', 'Three more boxes carry on up the neck. Five boxes cover every fret.'),
    {
      id: SCALE_CLIMB,
      key: 'climb',
      title: 'Climb the neck',
      text: 'One long run from the bottom of the neck to the top, moving from each box into the next.',
      share: progress.isDone(SCALE_CLIMB) ? 1 : 0,
      meta: `All five boxes, ${CLIMB.length} notes in one go`,
      started: false,
    },
    {
      id: SCALE_ANY_KEY,
      key: 'anyKey',
      title: 'Any key',
      text: 'A key and a box number come up. Find the root, put your hand around it, play the box.',
      share: progress.isDone(SCALE_ANY_KEY) ? 1 : 0,
      meta: anyKey.best !== null ? `Best round: ${formatClock(anyKey.best)}` : `${ROUND} boxes a round, timed`,
      started: anyKey.best !== null,
    },
  ]);

  onMount(() => scrollTo(0, 0)); // back from a lesson, start at the top
</script>

<PathTabs />

<div class="learn-head">
  <div class="kicker ends"><span>Learn</span> <span>Path 2</span></div>
  <h1 class="learn-title">The major scale</h1>
  <p class="learn-lede">
    Seven notes that sound right together: do, re, mi. On the guitar you play them in boxes: the notes your hand reaches without moving. Five boxes cover the
    whole neck.
  </p>
</div>

{#each STARTS as start (start.id)}
  <StartCard
    no={start.no}
    id="{start.key}Start"
    titleId="{start.key}Title"
    openId="{start.key}Open"
    title={start.title}
    text={start.text}
    href="#learn/{start.id}"
    done={progress.isDone(start.id)}
    featured={next === start.id}
    primary={next === start.id}
  >
    {#snippet chips()}
      {#if start.no === 0}
        {#each [2, 2, 1, 2, 2, 2, 1] as step, i (i)}<span class:on={step === 1}>{step}</span>{/each}
      {:else}
        {#each ['1', '2', '3', '4'] as finger (finger)}<span>{finger}</span>{/each} a finger a fret
      {/if}
    {/snippet}
  </StartCard>
{/each}

<LessonCards {lessons} {next} first={2} />

<div class="scale-path-more">
  <YourNeck />
  <section class="lesson-part scale-part">
    <h2 class="run-title">Why learn it</h2>
    <p class="key-note">
      Melodies, riffs and solos are made mostly of scale notes. Know the five boxes and you know where the right notes are, anywhere on the neck, in any key.
    </p>
    <h2 class="run-title">After this</h2>
    <p class="key-note">
      <strong>Chords in the boxes.</strong> Each box has a chord shape hidden in it, including your two barre shapes. Once the boxes are solid, the two paths
      join up.
    </p>
  </section>
</div>
