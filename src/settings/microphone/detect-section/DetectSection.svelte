<!--
  Settings' chord detection section (see microphone.css): with the microphone on, what it hears
  and how well that matched; then how strictly chords are judged, how quickly readings follow the
  sound, and the guitar's tone.
-->
<script lang="ts">
  import { STRICTNESS, TONES } from '../../../common/audio/chroma.ts';
  import { RESPONSE } from '../../../common/audio/response.ts';
  import { chordLabel, chordOf } from '../../../common/chords/chords.ts';
  import { CONFIDENT_MATCH, live } from '../../../trainer/live.svelte.ts';
  import { mic } from '../../../common/audio/mic.svelte.ts';
  import { settings, updateSettings } from '../../settings.svelte.ts';
  import { tone } from '../../../tone/tone.svelte.ts';
  import Segmented from '../../../ui/segmented/Segmented.svelte';
  import ChromaBars from '../chroma-bars/ChromaBars.svelte';
  import Row from '../../../ui/row/Row.svelte';
  import type { StrictnessName } from '../../../common/audio/chroma.types.ts';
  import type { ResponseName } from '../../../common/audio/response.types.ts';

  const options = <K extends string>(levels: Record<K, { label: string }>) =>
    Object.keys(levels)
      .filter((value): value is K => value in levels)
      .map((value) => ({ value, label: levels[value].label }));

  function setStrictness(strictness: StrictnessName) {
    updateSettings({ strictness });
    live.refresh();
  }

  const setResponse = (response: ResponseName) => updateSettings({ response });

  const on = $derived(mic.state === 'on');
  /** The chord heard, and how well it matched, said quietly beside it. */
  const hearing = $derived(
    !live.heard
      ? { name: '—' }
      : live.heard.score >= CONFIDENT_MATCH
        ? { name: chordLabel(chordOf(live.heard.id)), match: `${Math.round(live.heard.score * 100)}% match` }
        : { name: 'not sure' },
  );
</script>

<section class="modal-section" id="detectSection" aria-labelledby="detectHeading">
  <h3 class="sub-head" id="detectHeading">Chord detection</h3>
  {#if on}
    <div class="detect-view">
      <ChromaBars />
      <p class="hearing">
        Hearing <strong id="hearing">{hearing.name}</strong>{#if hearing.match}{' '}<span class="note">{hearing.match}</span>{/if}
      </p>
    </div>
  {/if}
  <Row label="Strictness" labelId="strictLabel">
    <Segmented id="strictSeg" aria-labelledby="strictLabel" options={options(STRICTNESS)} value={settings.strictness} onpick={setStrictness} />
  </Row>
  <Row label="Responsiveness" labelId="responseLabel">
    <Segmented id="responseSeg" aria-labelledby="responseLabel" options={options(RESPONSE)} value={settings.response} onpick={setResponse} />
  </Row>
  <Row label="Guitar tone" labelId="toneLabel">
    <Segmented id="toneSeg" aria-labelledby="toneLabel" options={options(TONES)} value={settings.tone} onpick={(t) => tone.set(t)} />
  </Row>
</section>
