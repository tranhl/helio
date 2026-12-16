<!--
  The gallery's type: the shared classes for a line's parts and for headings (base.css, type.css,
  cards.css). They stay classes, not components: each styles text on whatever element the place
  needs, a p, a span, an h3, and does nothing else.
-->
<script lang="ts">
  import Icon from '../../icon/Icon.svelte';
  import Specimen from '../specimen/Specimen.svelte';
</script>

<section class="gallery-section" id="type" aria-labelledby="typeTitle">
  <h2 id="typeTitle">Type</h2>
  <p class="hint">Classes, not components: put on the element the place needs. Never a dot between the parts of a line.</p>
  <div class="specimens">
    <Specimen label="h2: a title, in capitals; in a card, a square before it (see Cards)">
      <h2>Tempo ladder</h2>
    </Specimen>
    <Specimen label=".kicker: the short line over a title">
      <p class="kicker">Lesson 2</p>
    </Specimen>
    <Specimen label=".kicker.ends: its facts at the far end">
      <p class="kicker ends"><span>Lesson 2</span> <span>About 5 minutes</span></p>
    </Specimen>
    <Specimen label=".sub-head: a heading inside a card, with its .note">
      <h3 class="sub-head ends"><span>By chord</span> <span class="note">average change</span></h3>
    </Specimen>
    <Specimen label=".ends: a line's start and what goes with it at the far end, wrapping when there's no room">
      <p class="ends narrow"><span>Spider walk on the top string</span> <span class="note">fret 5</span></p>
    </Specimen>
    <Specimen label=".facts: facts kept whole, a figure in each in bold">
      <p class="facts narrow"><span><b>120</b> bpm</span> <span><b>4</b> bars</span> <span>Challenge <b>3.0 s</b></span></p>
    </Specimen>
    <Specimen label=".note: the quieter part of a line">
      <p>Right and in time <span class="note">0.4 s faster than last run</span></p>
    </Specimen>
    <Specimen label=".hint: a line of help">
      <p class="hint">Strum the chord, and hold it until it turns green.</p>
    </Specimen>
    <Specimen label=".error: what went wrong">
      <p class="error">The microphone was turned down: try again from Settings.</p>
    </Specimen>
    <Specimen label="kbd: a key that does the same; gone on a touch screen">
      <p class="facts">
        <span><kbd>Space</kbd> start or stop</span> <span><kbd>H</kbd> chart</span> <span><kbd><Icon name="arrow-right" label="Right" /></kbd> skip</span>
      </p>
    </Specimen>
    <Specimen label=".sr-only: words a screen reader hears and the page doesn't show, here after Shown">
      <p>Shown <span class="sr-only">and read out, not shown</span></p>
    </Specimen>
    <Specimen label="Long words: a heading that wraps balances its lines on a phone" wide>
      <h2>A heading long enough to wrap onto a second line at a phone's width, to show how it breaks</h2>
    </Specimen>
  </div>
</section>
