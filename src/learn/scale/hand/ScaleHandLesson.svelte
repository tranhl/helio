<!--
  Lesson 1 of the major scale, the scale under one hand (see scale-hand.svelte.ts), in three
  parts: the same note in several places (TwinsPart); box 1 built a note at a time (BuildPart);
  and the hand moved along the neck, where five places hold the whole scale (MovePart).
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { scaleHand as lesson } from './scale-hand.svelte.ts';
  import Icon from '../../../ui/icon/Icon.svelte';
  import LessonBar from '../../lesson-bar/LessonBar.svelte';
  import LessonBack from '../../lesson-back/LessonBack.svelte';
  import BuildPart from './build-part/BuildPart.svelte';
  import MovePart from './move-part/MovePart.svelte';
  import TwinsPart from './twins-part/TwinsPart.svelte';

  onMount(() => scrollTo(0, 0));
</script>

<div class="learn-head">
  <LessonBack href="#learn/major-scale" />
  <div class="kicker ends"><span>Lesson 1</span> <span class="facts"><span>3 ideas</span> <span><Icon name="clock" /> 10 min</span></span></div>
  <span class="interactive-tag"><span aria-hidden="true"></span>Interactive lesson: have your guitar ready</span>
  <h1 class="learn-title small">The scale under one hand</h1>
  <p class="learn-lede">
    This lesson uses G major, the major scale that starts on G. Along one string it takes twelve frets, and your hand never stops moving. Guitarists keep the
    hand still instead, and fetch the notes from the other strings. All the notes of the scale your hand can reach without sliding along the neck are called a
    box.
  </p>
</div>

<TwinsPart />

<BuildPart />

<MovePart />

<LessonBar heard={lesson.heard ?? 'Play the circled note in part 2.'} />
