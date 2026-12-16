<!-- The Barre chords card: which barre chords to practise, by shape, quality and the frets the barre lies across. -->
<script lang="ts">
  import { BARRE_FRET_MAX, BARRE_FRET_MIN, BARRE_QUALITIES, BARRE_SHAPE_IDS, BARRE_SHAPES } from '../../../common/chords/barre.ts';
  import { barreChords, CATEGORIES, STRING_MIDI } from '../../../common/chords/chords.ts';
  import { describeStrings } from '../../../common/audio/chroma.ts';
  import { setBarre } from '../run-setup.ts';
  import { settings } from '../../../settings/settings.svelte.ts';
  import SavedPanel from '../../../settings/saved-panel/SavedPanel.svelte';
  import Stepper from '../../../ui/stepper/Stepper.svelte';
  import Field from '../../../ui/field/Field.svelte';
  import Chip from '../../../ui/chip/Chip.svelte';
  import LinkButton from '../../../ui/link-button/LinkButton.svelte';

  const QUALITY_IDS = CATEGORIES.map((c) => c.id);
  const ROOTS = BARRE_QUALITIES.major.roots;

  /** The list with `item` added (in `order`) or taken out. */
  const toggled = <T,>(list: T[], item: T, order: readonly T[]) => order.filter((x) => (x === item ? !list.includes(x) : list.includes(x)));

  const barre = $derived(settings.barre);
  const count = $derived(barreChords(barre).length);
  const allQualities = $derived(QUALITY_IDS.every((id) => barre.qualities.includes(id)));

  /** "E shape: F to B": the roots at each end of the range, for each shape picked. */
  const span = $derived(
    barre.shapes.map((shape) => {
      const root = (fret: number) => ROOTS[(STRING_MIDI[BARRE_SHAPES[shape].rootString] + fret) % 12];
      return `${shape} shape: ${barre.from === barre.to ? root(barre.from) : `${root(barre.from)} to ${root(barre.to)}`}`;
    }),
  );
</script>

<SavedPanel panel="barre">
  {#snippet head()}
    <h2 id="barreHeading">Barre chords</h2>
    <span class="hint" id="barreCount">{count} selected</span>
  {/snippet}
  <div class="chord-group">
    <div class="group-head"><span class="group-title" id="barreShapesLabel">Shapes</span></div>
    <div class="chips" id="barreShapes" role="group" aria-labelledby="barreShapesLabel">
      {#each BARRE_SHAPE_IDS as shape (shape)}
        <Chip
          data-shape={shape}
          pressed={barre.shapes.includes(shape)}
          title="Root on {describeStrings([BARRE_SHAPES[shape].rootString])}"
          onclick={() => setBarre({ shapes: toggled(barre.shapes, shape, BARRE_SHAPE_IDS) })}>{shape} shape</Chip
        >
      {/each}
    </div>
  </div>
  <div class="chord-group">
    <div class="group-head">
      <span class="group-title" id="barreQualitiesLabel">Qualities</span>
      <LinkButton id="barreQualitiesAll" onclick={() => setBarre({ qualities: allQualities ? [] : [...QUALITY_IDS] })}
        >{allQualities ? 'Clear' : 'All'}</LinkButton
      >
    </div>
    <div class="chips" id="barreQualities" role="group" aria-labelledby="barreQualitiesLabel">
      {#each QUALITY_IDS as quality (quality)}
        <Chip
          data-quality={quality}
          pressed={barre.qualities.includes(quality)}
          onclick={() => setBarre({ qualities: toggled(barre.qualities, quality, QUALITY_IDS) })}>{BARRE_QUALITIES[quality].label}</Chip
        >
      {/each}
    </div>
  </div>
  <div class="control-pair">
    <Field label="From fret" labelId="barreFromLabel">
      <Stepper
        role="group"
        aria-labelledby="barreFromLabel"
        less={{ id: 'barreFromDown', label: 'Lower first fret', disabled: barre.from <= BARRE_FRET_MIN, onclick: () => setBarre({ from: barre.from - 1 }) }}
        more={{ id: 'barreFromUp', label: 'Raise first fret', disabled: barre.from >= barre.to, onclick: () => setBarre({ from: barre.from + 1 }) }}
      >
        <output class="time-value" id="barreFrom" aria-labelledby="barreFromLabel">{barre.from}</output>
      </Stepper>
    </Field>
    <Field label="To fret" labelId="barreToLabel">
      <Stepper
        role="group"
        aria-labelledby="barreToLabel"
        less={{ id: 'barreToDown', label: 'Lower last fret', disabled: barre.to <= barre.from, onclick: () => setBarre({ to: barre.to - 1 }) }}
        more={{ id: 'barreToUp', label: 'Raise last fret', disabled: barre.to >= BARRE_FRET_MAX, onclick: () => setBarre({ to: barre.to + 1 }) }}
      >
        <output class="time-value" id="barreTo" aria-labelledby="barreToLabel">{barre.to}</output>
      </Stepper>
    </Field>
  </div>
  {#if barre.shapes.length}
    <p class="hint facts" id="barreHint">{#each span as fact, i (i)}{i ? ' ' : ''}<span>{fact}</span>{/each}</p>
  {/if}
</SavedPanel>
