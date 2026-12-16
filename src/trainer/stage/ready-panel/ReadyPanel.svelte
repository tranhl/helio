<!-- Between runs, before the first: what Start will do, and anything stopping it (no chords, no microphone). -->
<script lang="ts">
  import { GRACE } from '../../attempt.ts';
  import { BARRE_QUALITIES } from '../../../common/chords/barre.ts';
  import { barreChords, chordOf, CHORDS } from '../../../common/chords/chords.ts';
  import { formatClock, formatSeconds } from '../../../common/format.ts';
  import { mic } from '../../../common/audio/mic.svelte.ts';
  import { buzzDetectionOn, runChordIds, settings } from '../../../settings/settings.svelte.ts';
  import Button from '../../../ui/button/Button.svelte';

  const count = $derived(runChordIds().length);
  const inOrder = $derived(settings.mode === 'challenge' && settings.order === 'sequential');
  // In order, the run loops through the chords in the order they were picked.
  const chords = $derived(inOrder ? settings.pool.map(chordOf) : CHORDS.filter((chord) => settings.pool.includes(chord.id)));
  /** The barre chords, described as they were picked, as facts: "14 barre chords", "E shape", "Major, Minor", "frets 1–7". */
  const barre = $derived.by(() => {
    const { shapes, qualities, from, to } = settings.barre;
    const n = barreChords(settings.barre).length;
    if (n === 0) return null;
    return [
      `${n} barre chord${n === 1 ? '' : 's'}`,
      shapes.length > 1 ? `${shapes.join(' and ')} shapes` : `${shapes[0]} shape`,
      qualities.map((q) => BARRE_QUALITIES[q].label).join(', '),
      from === to ? `fret ${from}` : `frets ${from}–${to}`,
    ];
  });
  const challenge = $derived(settings.mode === 'challenge');
</script>

<div class="ready">
  {#if count === 0}
    <p class="ready-title">No chords picked</p>
  {:else}
    <p class="ready-title">Ready when you are</p>
    <p class="ready-setup facts">
      <span>{challenge ? 'Challenge' : 'Practice'}</span>
      <span>{#if challenge}<b>{formatSeconds(settings.timeLimit)}</b> per chord{:else}no time limit{/if}</span>
      <span>{#if settings.runLength}<b>{settings.runLength}</b> chords{:else}endless{/if}</span>
      {#if challenge && settings.runLength}<span>up to <b>{formatClock((settings.timeLimit + GRACE) * settings.runLength)}</b></span>{/if}
      {#if !buzzDetectionOn()}<span>no buzz check</span>{/if}
    </p>
    <ul class="ready-chords" aria-label="Chords in this run">
      {#each chords as chord (chord.id)}
        <li>{chord.name}</li>
      {/each}
      {#if barre}
        <li class="ready-barre facts" id="readyBarre">{#each barre as fact, i (i)}{i ? ' ' : ''}<span>{fact}</span>{/each}</li>
      {/if}
    </ul>
    {#if mic.state === 'failed'}
      <!-- Nothing can be scored without the microphone: say why, and offer to ask again. -->
      <div class="ready-mic">
        <p class="error">{mic.error || 'No microphone.'}</p>
        {#if mic.canRetry}
          <Button small onclick={() => mic.request()}>Try again</Button>
        {/if}
      </div>
    {/if}
  {/if}
</div>
