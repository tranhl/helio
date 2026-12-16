<!-- Make it your own: the progression, a chord a bar, and the strumming pattern, a slot at a time. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { CATEGORIES, CHORDS } from '../../common/chords/chords.ts';
  import { EIGHTHS, MAX_BARS, SIXTEENTHS } from '../rhythm.ts';
  import { rhythm } from '../rhythm.svelte.ts';
  import Dropdown from '../../ui/dropdown/Dropdown.svelte';
  import Segmented from '../../ui/segmented/Segmented.svelte';
  import Icon from '../../ui/icon/Icon.svelte';
  import { counts, slotIcon, slotLabel } from '../text.ts';
  import Card from '../../ui/card/Card.svelte';
  import LinkButton from '../../ui/link-button/LinkButton.svelte';

  // Each chord under its kind, as a select's optgroups.
  const CHORD_OPTIONS = CATEGORIES.flatMap(({ id, label }) => CHORDS.filter((c) => c.category === id).map((chord) => ({ value: chord.id, label: chord.name, group: label })));
  const GRID_OPTIONS = [
    { value: EIGHTHS, label: 'Eighths' },
    { value: SIXTEENTHS, label: 'Sixteenths' },
  ];

  let list: HTMLOListElement;
  const chords = $derived(rhythm.progression.chords);
  const slots = $derived(rhythm.pattern.slots);
  const sixteenths = $derived(slots.length === SIXTEENTHS);

  /** Keeps focus in the list after a bar comes or goes. */
  async function focusBar(index: number) {
    await tick();
    const dropdowns = list.querySelectorAll<HTMLButtonElement>('.dropdown-btn');
    dropdowns[Math.min(index, dropdowns.length - 1)]?.focus();
  }

  function removeBar(index: number) {
    rhythm.editProgression((bars) => bars.splice(index, 1));
    focusBar(index); // the bar that took this one's place
  }

  function addBar() {
    rhythm.editProgression((bars) => bars.push(bars[bars.length - 1]));
    focusBar(Infinity);
  }
</script>

<Card class="rhythm-build" aria-labelledby="buildHeading">
  {#snippet head()}
    <h2 id="buildHeading">Make it your own</h2>
  {/snippet}
  <div class="build-part">
    <div class="group-head">
      <span class="group-title" id="barEditLabel">Chords, one a bar</span>
      <LinkButton id="addBar" disabled={rhythm.running || chords.length >= MAX_BARS} onclick={addBar}>+ Add a bar</LinkButton>
    </div>
    <ol class="bar-edit" id="barEdit" aria-labelledby="barEditLabel" bind:this={list}>
      {#each chords as id, i (i)}
        <li data-bar={i}>
          <span id="barChord{i + 1}Label" hidden>Bar {i + 1}</span>
          <Dropdown
            id="barChord{i + 1}"
            labelledby="barChord{i + 1}Label"
            value={id}
            options={CHORD_OPTIONS}
            disabled={rhythm.running}
            onpick={(chord) => rhythm.editProgression((bars) => (bars[i] = chord))}
          /><button
            type="button"
            class="bar-remove"
            aria-label="Remove bar {i + 1}"
            hidden={chords.length === 1}
            disabled={rhythm.running}
            onclick={() => removeBar(i)}><Icon name="cross" /></button
          >
        </li>
      {/each}
    </ol>
  </div>
  <div class="build-part">
    <div class="group-head">
      <span class="group-title" id="strumEditLabel">Strums</span>
      <Segmented
        id="gridSeg"
        aria-label="Slots a bar"
        options={GRID_OPTIONS}
        value={slots.length}
        disabled={rhythm.running}
        onpick={(size) => rhythm.setGrid(size)}
      />
    </div>
    <div class="strum-edit" class:sixteenths id="strumEdit" role="group" aria-labelledby="strumEditLabel">
      {#each counts(slots.length) as count, i (i)}
        <button
          type="button"
          class="strum-slot {count.beat ? 'on' : 'off'}"
          class:strum={Boolean(slots[i])}
          data-slot={i}
          aria-label={slotLabel(count, slots[i])}
          disabled={rhythm.running}
          onclick={() => rhythm.editStrum(i)}
        >
          <span class="arrow"><Icon name={slotIcon(slots[i])} /></span><span class="count">{count.count}</span>
        </button>
      {/each}
    </div>
  </div>
</Card>
