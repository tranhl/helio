<!-- How a Rhythm run went: strums on the beat, clean bars, the timing's lean, and each bar. -->
<script lang="ts">
  import { chordOf } from '../common/chords/chords.ts';
  import { gradeStrum } from './rhythm.ts';
  import { barText, leanText, ms, strumTitle } from './text.ts';
  import type { RunResult } from './rhythm.types.ts';

  interface Props {
    result: RunResult;
  }

  let { result }: Props = $props();
  const { complete, progression, pattern, bpm, summary, verdicts, strums } = $derived(result);
  const clean = $derived(verdicts.filter((v) => v.result === 'clean').length);
  const lean = $derived(leanText(summary.lean));
  const notes = $derived(
    [summary.missed && `${summary.missed} strum${summary.missed > 1 ? 's' : ''} missed`, summary.extra && `${summary.extra} extra`]
      .filter(Boolean)
      .join(', '),
  );
</script>

<p class="results-head ends">
  <strong>{complete ? 'Run complete' : 'Run stopped'}</strong>
  <span class="facts"><span>{progression.label}</span> <span>{pattern.label}</span> <span><b>{bpm}</b> bpm</span></span>
</p>
<div class="results-hero">
  <div class="hero-stat">
    <span class="hero-value">{summary.onBeat === null ? '–' : `${Math.round(summary.onBeat * 100)}%`}</span><span class="hero-label"
      >strums on the beat</span
    ><span class="hero-delta">{summary.heard} of {summary.planned} heard</span>
  </div>
  <div class="hero-stat"><span class="hero-value">{clean}/{verdicts.length}</span><span class="hero-label">clean bars</span></div>
  <div class="hero-stat">
    <span class="hero-value">{lean.value}</span><span class="hero-label">{lean.label}</span>{#if summary.spread !== null}<span class="hero-delta"
        >steady to ±{ms(summary.spread)}</span
      >{/if}
  </div>
</div>
{#if notes}<p class="hint">{notes}.</p>{/if}
<ol class="bar-results">
  {#each verdicts as verdict, i (i)}
    <li class={verdict.result === 'clean' ? 'clean' : 'issue'}>
      <span class="bar-num">{i + 1}</span><span class="bar-chord">{chordOf(verdict.chordId).name}</span><span class="bar-strums"
        >{#each strums[i] as strum, j (j)}<span class="dot {gradeStrum(strum.offset)}" title={strumTitle(strum.offset)}></span>{/each}</span
      ><span class="bar-verdict">{barText(verdict)}</span>
    </li>
  {/each}
</ol>
