<!--
  The gallery's controls, each working: Segmented, Dropdown, Stepper, Switch, Toggle and Chip, and
  the two ways a control sits with its label, Field (over it) and Row (beside it).
-->
<script lang="ts">
  import Card from '../../card/Card.svelte';
  import Chip from '../../chip/Chip.svelte';
  import Dropdown from '../../dropdown/Dropdown.svelte';
  import Field from '../../field/Field.svelte';
  import Row from '../../row/Row.svelte';
  import Segmented from '../../segmented/Segmented.svelte';
  import Specimen from '../specimen/Specimen.svelte';
  import Stepper from '../../stepper/Stepper.svelte';
  import Switch from '../../switch/Switch.svelte';
  import Toggle from '../../toggle/Toggle.svelte';

  const MIN_BPM = 40;
  let mode = $state('challenge');
  let value = $state('eighths');
  let order = $state('shuffled');
  let bpm = $state(MIN_BPM);
  let on = $state(true);
  let chart = $state(true);
  let next = $state(false);
  let volume = $state(70);
  let picked = $state(['G', 'Em']);

  const toggle = (id: string) => (picked = picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);
</script>

<section class="gallery-section" id="controls" aria-labelledby="controlsTitle">
  <h2 id="controlsTitle">Controls</h2>
  <div class="specimens">
    <Specimen label="Field: a label over its control, here a Segmented" component="Field Segmented">
      <Field label="Mode" labelId="galleryModeLabel">
        <Segmented
          id="galleryMode"
          aria-labelledby="galleryModeLabel"
          options={[
            { value: 'challenge', label: 'Challenge' },
            { value: 'practice', label: 'Practice' },
          ]}
          value={mode}
          onpick={(picked) => (mode = picked)}
        />
      </Field>
    </Specimen>
    <Specimen label="Field with a note at its label's far end; Segmented with notes" component="Field Segmented">
      <Field label="Notes to a click" labelId="galleryNotesLabel">
        {#snippet note()}<span class="note">eighths picked</span>{/snippet}
        <Segmented
          aria-labelledby="galleryNotesLabel"
          options={[
            { value: 'quarters', label: 'Quarters', note: '1 a click' },
            { value: 'eighths', label: 'Eighths', note: '2 a click' },
          ]}
          {value}
          onpick={(picked) => (value = picked)}
        />
      </Field>
    </Specimen>
    <Specimen label="Segmented with icons, and disabled" component="Segmented">
      <Segmented
        aria-label="Way"
        options={[
          { value: 'up', label: 'Up', icon: 'arrow-up' },
          { value: 'down', label: 'Down', icon: 'arrow-down' },
        ]}
        value="up"
        onpick={() => {}}
      />
      <Segmented aria-label="Mode, disabled" options={[{ value: 'a', label: 'Challenge' }, { value: 'b', label: 'Practice' }]} value="a" disabled onpick={() => {}} />
    </Specimen>
    <Specimen label="Dropdown: a list in groups" component="Dropdown Field">
      <Field label="Order" labelId="galleryOrderLabel">
        <Dropdown
          id="galleryOrder"
          labelledby="galleryOrderLabel"
          options={[
            { value: 'shuffled', label: 'Shuffled' },
            { value: 'listed', label: 'As listed' },
            { value: '1234', label: '1 2 3 4', group: 'Finger orders' },
            { value: '4321', label: '4 3 2 1', group: 'Finger orders' },
          ]}
          value={order}
          onpick={(picked) => (order = picked)}
        />
      </Field>
    </Specimen>
    <Specimen label="Dropdown disabled" component="Dropdown">
      <span class="field-label" id="galleryOffLabel">Order</span>
      <Dropdown id="galleryOff" labelledby="galleryOffLabel" options={[{ value: 'a', label: 'Shuffled' }]} value="a" disabled onpick={() => {}} />
    </Specimen>
    <Specimen label="Stepper: at its least, minus disabled and saying why" component="Stepper Field">
      <Field label="Tempo" labelId="galleryTempoLabel">
        <Stepper
          role="group"
          aria-labelledby="galleryTempoLabel"
          less={{ label: 'Slower', disabled: bpm <= MIN_BPM, title: `${MIN_BPM} bpm at the least`, onclick: () => (bpm -= 5) }}
          more={{ label: 'Faster', onclick: () => (bpm += 5) }}
        >
          <output class="time-value">{bpm} bpm</output>
        </Stepper>
      </Field>
    </Specimen>
    <Specimen label="Switch, with its words and an icon, and disabled" component="Switch">
      <Switch id="gallerySwitch" checked={on} text={on ? 'On' : 'Off'} onchange={(checked) => (on = checked)} />
      <Switch id="galleryReverse" checked={false} text="Reverse" icon="reverse" onchange={() => {}} />
      <Switch id="galleryMirror" checked disabled text="Mirror" icon="mirror" onchange={() => {}} />
    </Specimen>
    <Specimen label="Toggle: each on or off by itself" component="Toggle">
      <div class="toggles" role="group" aria-label="Show">
        <Toggle id="galleryChart" text="Chart" checked={chart} onchange={(checked) => (chart = checked)} />
        <Toggle id="galleryNext" text="Next" checked={next} onchange={(checked) => (next = checked)} />
      </div>
    </Specimen>
    <Specimen label="Chip: in or out of a run, a preset, and disabled" component="Chip">
      <div class="chips" role="group" aria-label="Chords">
        {#each ['G', 'C', 'D', 'Em', 'Am'] as id (id)}
          <Chip pressed={picked.includes(id)} onclick={() => toggle(id)}>{id}</Chip>
        {/each}
        <Chip preset>Beginner</Chip>
        <Chip pressed={false} disabled>F</Chip>
      </div>
    </Specimen>
    <Specimen label="Card class controls: the Fields of a run's options side by side, as the views lay them out" component="Card Field Stepper Segmented" wide>
      <Card class="controls" aria-label="Run settings">
        <Field label="Mode" labelId="galleryCardModeLabel">
          <Segmented
            aria-labelledby="galleryCardModeLabel"
            options={[
              { value: 'challenge', label: 'Challenge' },
              { value: 'practice', label: 'Practice' },
            ]}
            value={mode}
            onpick={(picked) => (mode = picked)}
          />
        </Field>
        <Field label="Tempo" labelId="galleryCardTempoLabel">
          <Stepper
            role="group"
            aria-labelledby="galleryCardTempoLabel"
            less={{ label: 'Slower', disabled: bpm <= MIN_BPM, onclick: () => (bpm -= 5) }}
            more={{ label: 'Faster', onclick: () => (bpm += 5) }}
          >
            <output class="time-value">{bpm} bpm</output>
          </Stepper>
        </Field>
        <Field label="Show" labelId="galleryCardShowLabel">
          <div class="toggles" role="group" aria-labelledby="galleryCardShowLabel">
            <Toggle id="galleryCardChart" text="Chart" checked={chart} onchange={(checked) => (chart = checked)} />
            <Toggle id="galleryCardNext" text="Next" checked={next} onchange={(checked) => (next = checked)} />
          </div>
        </Field>
      </Card>
    </Specimen>
    <Specimen label="Row: a label beside its control, here a range; over it on a phone" component="Row" wide>
      <div>
        <Row label="Volume" labelId="galleryVolumeLabel">
          <input type="range" min="0" max="100" aria-labelledby="galleryVolumeLabel" bind:value={volume} />
        </Row>
        <Row label="A label long enough to wrap" labelId="galleryLongLabel">
          <Segmented aria-labelledby="galleryLongLabel" options={[{ value: 'a', label: 'One' }, { value: 'b', label: 'Two' }]} value="a" onpick={() => {}} />
        </Row>
      </div>
    </Specimen>
  </div>
</section>
