<!--
  Lesson 0 of the major scale, what a scale is (see scale-basics.svelte.ts): the do-re-mi to
  hear, its steps along one string, the scale to play there, and why the next lesson keeps
  the hand still.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { ACCENT_NAMES } from '../../../common/theme.ts';
  import { settings } from '../../../settings/settings.svelte.ts';
  import { INLAYS, noteName, OPEN, scaleNames, SOLFEGE } from '../scale.ts';
  import { ONE_STRING, scaleBasics as lesson, START_FRETS } from './scale-basics.svelte.ts';
  import Check from '../../../ui/check/Check.svelte';
  import Icon from '../../../ui/icon/Icon.svelte';
  import LessonBar from '../../lesson-bar/LessonBar.svelte';
  import Segmented from '../../../ui/segmented/Segmented.svelte';
  import Button from '../../../ui/button/Button.svelte';

  onMount(() => scrollTo(0, 0));

  const FRETS = Array.from({ length: 21 }, (_, n) => n);
  const names = $derived(scaleNames(lesson.key));
  const keyOptions = $derived(START_FRETS.map((fret) => ({ value: fret, label: noteName(OPEN[0] + fret, lesson.key) })));
  const notes = $derived(ONE_STRING.map((step, i) => ({ fret: lesson.root + step, degree: (i % 7) + 1 })));
  const steps = $derived(notes.slice(1).map((note, i) => ({ from: notes[i].fret, to: note.fret, size: note.fret - notes[i].fret })));
  const next = $derived(lesson.played ? null : lesson.run[lesson.at]);
  const runNames = $derived(lesson.run.map((midi) => noteName(midi, lesson.key)));
</script>

<div class="learn-head">
  <Button variant="ghost" small class="lesson-back" href="#learn/major-scale" id="lessonBack">
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" /></svg>All lessons
  </Button>
  <div class="kicker ends"><span>Start here</span> <span class="facts"><span><Icon name="clock" /> 5 min</span></span></div>
  <span class="interactive-tag"><span aria-hidden="true"></span>Interactive lesson: have your guitar ready</span>
  <h1 class="learn-title small">What a scale is</h1>
  <p class="learn-lede">
    A scale is a short list of notes that sound right together. The major scale is the do-re-mi you already know: seven notes, then the first one again,
    higher. Most melodies, and most solos, stick to the notes of one scale. That scale is the song's key: a song in G major uses mostly the notes of the G
    major scale.
  </p>
</div>

<section class="lesson-part scale-part" aria-labelledby="scalePart1">
  <div class="part-text">
    <h2 id="scalePart1"><span class="part-no">1</span>Seven notes, then the first again</h2>
    <p>
      Pick a note to start on and hear its major scale. The note a scale starts on is its root, and the scale is named after it: start on G and you get G
      major. Whichever note it starts on, it's the same do-re-mi, just higher or lower.
    </p>
  </div>
  <div class="play-row">
    <span class="field-label">Start on</span>
    <Segmented id="scaleKey" aria-label="Start on" options={keyOptions} value={lesson.root} onpick={(fret) => lesson.pick(fret)} />
    <Button id="scaleListen" onclick={() => lesson.listen()}>
      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 4l14 8-14 8z" fill="currentColor" /></svg>Hear it
    </Button>
  </div>
  <ol class="scale-notes" id="scaleNotes" aria-label="{lesson.key.name} major: {names.join(' ')}">
    {#each names as name, i (i)}
      <li class:root={i === 0 || i === 7} class:playing={i === lesson.playing}><b>{name}</b><span>{SOLFEGE[i % 7]}</span></li>
    {/each}
  </ol>
  <p class="key-note">
    Some scales need a note with ♯ or ♭. ♯, said “sharp”, means one fret higher; ♭, said “flat”, one fret lower. So F♯ is the note one fret above F, and B♭
    the note one fret below B.
  </p>
</section>

<section class="lesson-part scale-part" aria-labelledby="scalePart2">
  <div class="part-text">
    <h2 id="scalePart2"><span class="part-no">2</span>The recipe: two frets, two frets, one</h2>
    <p>
      Play it on one string and you can see how it's made. Each note is two frets above the last, except two steps of one fret: from the 3rd note to the
      4th, and from the 7th to the root again. That top root is twelve frets above the first: the same note, higher. That distance is called an octave.
      Start on any fret, follow the steps, and you get that note's major scale.
    </p>
    <p>
      Here it starts on {lesson.key.name}, fret {lesson.root} of the low E string: the thickest string, nearest your face as you play. Frets are the metal
      bars across the neck, counted from the end with the tuning pegs. To play fret {lesson.root}, press the string down in the gap just before bar {lesson.root},
      counting from the tuning pegs, and pluck it. Fret 0 is the string played open, with no finger down.
    </p>
  </div>
  <div class="neck-wrap">
    <div
      class="one-string"
      role="img"
      aria-label="{lesson.key.name} major on the low E string: frets {notes.map((n) => n.fret).join(', ')}. Steps of 2, 2, 1, 2, 2, 2, 1 frets."
    >
      {#each FRETS as fret (fret)}<span class="neck-no" class:inlay={INLAYS.includes(fret)} style:grid-column={fret + 1}>{fret}</span>{/each}
      {#each FRETS as fret (fret)}<span class="neck-cell" class:nut={fret === 0} style:grid-column={fret + 1}></span>{/each}
      {#each notes as note, i (i)}
        <span class="os-dot" style:grid-column={note.fret + 1}>
          <span class="neck-dot" class:root={note.degree === 1} class:ring={i === lesson.playing}>{note.degree}</span>
        </span>
      {/each}
      {#each steps as step, i (i)}
        <span class="os-step" class:half={step.size === 1} style:grid-column="{step.from + 1} / {step.to + 2}">{step.size}</span>
      {/each}
    </div>
  </div>
  <p class="key-note">
    Numbers on the string are the notes of the scale, 1 to 7 and 1 again; {ACCENT_NAMES[settings.theme]} 1 is the root. Under it, the frets from each to the next. Bold fret numbers
    are the frets most guitars mark with a dot, to help you find your place.
  </p>
</section>

<section class="lesson-part scale-part" aria-labelledby="scalePart3">
  <div class="part-text">
    <h2 id="scalePart3"><span class="part-no">3</span>Play it on one string</h2>
    <p>
      Now you: play the eight notes on your low E string, from the root up to the root an octave higher. The app hears each one, and says if a note is off,
      and by how much.
    </p>
  </div>
  <div class="run-strip" id="scaleRun" aria-label="{lesson.at} of {lesson.run.length} notes played">
    {#each runNames as name, i (i)}<span class:done={i < lesson.at || lesson.played} class:next={i === lesson.at && !lesson.played}>{name}</span>{/each}
  </div>
  {#if lesson.played}
    <p class="say good" id="scaleSay"><Check />Root to root, eight notes. That's the major scale.</p>
  {:else if lesson.feedback}
    <p class="say wrong" id="scaleSay">{lesson.feedback}</p>
  {:else if next !== null}
    <p class="say" id="scaleSay">Next: {noteName(next, lesson.key)}, fret {next - OPEN[0]} on the low E string.</p>
  {/if}
</section>

<section class="lesson-part scale-part" aria-labelledby="scalePart4">
  <div class="part-text">
    <h2 id="scalePart4"><span class="part-no">4</span>The catch</h2>
    <p>
      Along one string, eight notes take twelve frets: your hand slides the whole way, and it's hard to play fast or find your place. The next lesson keeps
      your hand still and fetches the same notes from the other strings.
    </p>
  </div>
  <div class="play-row">
    <span class="hint">Up next: the scale under one hand.</span>
    <span class="spacer"></span>
    <Button variant="primary" href="#learn/scale-hand" id="lessonDone" onclick={() => lesson.finish()}>Finish the lesson</Button>
  </div>
</section>

<LessonBar heard={lesson.heard ?? 'Play a note on the low E string.'} />
