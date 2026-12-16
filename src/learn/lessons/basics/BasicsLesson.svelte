<!--
  Lesson 0, how barre chords work: three short parts (NutPart, SlidePart, RootPart), each asking
  the player to play something, with the app listening along (see basics.svelte.ts). The lesson
  follows the part on screen, for the listening bar to show and go to.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { LOW_E_NOTES } from './barre.ts';
  import { describeStrings } from '../../../common/audio/chroma.ts';
  import { basics } from './basics.svelte.ts';
  import Icon from '../../../ui/icon/Icon.svelte';
  import LessonBar from '../../lesson-bar/LessonBar.svelte';
  import NutPart from './nut-part/NutPart.svelte';
  import RootPart from './root-part/RootPart.svelte';
  import SlidePart from './slide-part/SlidePart.svelte';
  import LessonBack from '../../lesson-back/LessonBack.svelte';
  import type { Heard } from './basics.types.ts';
  import type { HeardLine } from '../../lesson-bar/lesson-bar.types.ts';

  const parts: (HTMLElement | null)[] = []; // each part's section

  /** The part on screen: the last one whose top has passed 40% of the window, or at the page's end, the last. */
  function findPart() {
    const line = innerHeight * 0.4;
    let at = 1;
    parts.forEach((el, i) => {
      if (el && el.getBoundingClientRect().top <= line) at = i + 1;
    });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) at = parts.length;
    basics.part = at;
  }

  function go(part: number) {
    parts[part - 1]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  onMount(() => {
    scrollTo(0, 0);
    findPart();
  });

  /** What the listening bar says was heard, or before anything is, what to do. */
  function said(heard: Heard | null): HeardLine | string {
    if (!heard) return 'Play something.';
    if ('chord' in heard) return { name: heard.chord };
    const name = LOW_E_NOTES[heard.fret];
    if (!heard.placed) return { name, problem: 'not the E shape' };
    const where = heard.fret === 0 ? 'open E' : `E shape, fret ${heard.fret}`;
    if (!heard.missing.length) return { name, where };
    return { name, where, problem: `${describeStrings(heard.missing)} ${heard.missing.length > 1 ? "aren't" : "isn't"} ringing` };
  }
</script>

<svelte:window onscroll={findPart} onresize={findPart} />

<div class="learn-head">
  <LessonBack href="#learn" />
  <div class="kicker ends"><span>Start here</span> <span class="facts"><span>3 ideas</span> <span><Icon name="clock" /> 5 min</span></span></div>
  <span class="interactive-tag"><span aria-hidden="true"></span>Interactive lesson: have your guitar ready</span>
  <h1 class="learn-title small">How barre chords work</h1>
  <p class="learn-lede">
    You already know the open E chord. With three ideas, that one shape becomes twelve chords. Keep your guitar on your lap: each part asks you to play
    something, and the app listens and checks it.
  </p>
</div>

<section class="lesson-part part-1" class:current={basics.part === 1} id="part1" aria-labelledby="part1Title" bind:this={parts[0]}>
  <NutPart />
</section>

<section class="lesson-part part-2" class:current={basics.part === 2} id="part2" aria-labelledby="part2Title" bind:this={parts[1]}>
  <SlidePart />
</section>

<section class="lesson-part part-3" class:current={basics.part === 3} id="part3" aria-labelledby="part3Title" bind:this={parts[2]}>
  <RootPart />
</section>

<LessonBar heard={said(basics.heard)} part={basics.part} played={basics.played} onGo={go} />
