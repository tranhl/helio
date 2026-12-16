<!--
  The intro shown on a first visit: what the app does and how, why it needs the microphone
  (asked for only when the player says so, not as the page loads, see MicStep), and which tone
  their guitar has (GuitarStep). It can be seen again from Settings. The dialog acts for every
  step: their buttons say what they do in data-action, the tone's in data-tone.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { INTRO_STEPS, intro } from './intro.svelte.ts';
  import { mic } from '../common/audio/mic.svelte.ts';
  import { tone } from '../tone/tone.svelte.ts';
  import Icon from '../ui/icon/Icon.svelte';
  import Logo from '../ui/logo/Logo.svelte';
  import Button from '../ui/button/Button.svelte';
  import LinkButton from '../ui/link-button/LinkButton.svelte';
  import GuitarStep from './guitar-step/GuitarStep.svelte';
  import MicStep from './mic-step/MicStep.svelte';
  import type { IntroStep } from './intro.types.ts';

  let dialog: HTMLDialogElement;
  const steps = $state<Partial<Record<IntroStep, HTMLElement>>>({}); // each step's section
  const step = $derived(INTRO_STEPS[intro.step]);
  const last = INTRO_STEPS.length - 1;

  $effect(() => {
    if (intro.open && !dialog.open) dialog.showModal();
    else if (!intro.open && dialog.open) dialog.close();
  });

  // Each step's heading takes focus, so screen readers start there.
  $effect(() => {
    if (!intro.open) return;
    const name = step;
    tick().then(() => steps[name]?.querySelector('h2')?.focus());
  });

  function onclick(event: MouseEvent) {
    if (!(event.target instanceof Element)) return;
    const choice = event.target.closest<HTMLElement>('[data-tone]')?.dataset.tone;
    if (choice === 'acoustic' || choice === 'clean' || choice === 'distorted') return tone.set(choice);
    const action = event.target.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action === 'next') intro.go(intro.step + 1);
    else if (action === 'back') intro.go(intro.step - 1);
    else if (action === 'mic') mic.request();
    else if (action === 'skip' || action === 'tuner' || action === 'chords') intro.close(action);
  }

  // Escape skips the rest.
  function oncancel(event: Event) {
    event.preventDefault();
    intro.close('skip');
  }

  const on = $derived(mic.state === 'on');
</script>

<!-- First visit: what the app does, and why it needs the microphone, before the browser asks. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog class="intro" id="intro" aria-labelledby="introTitle" bind:this={dialog} {onclick} {oncancel}>
  <div class="intro-top">
    <ol class="intro-dots" id="introDots" aria-hidden="true">
      {#each INTRO_STEPS as name, i (name)}<li class:done={intro.shown && i <= intro.step}></li>{/each}
    </ol>
    <span class="sr-only" id="introProgress">Step {intro.step + 1} of {INTRO_STEPS.length}</span>
    <LinkButton data-action="skip" id="introSkip" hidden={intro.step === last}>Skip intro</LinkButton>
  </div>

  <section class="intro-step" data-step="welcome" hidden={step !== 'welcome'} bind:this={steps.welcome}>
    <Logo class="intro-art logo" />
    <h2 tabindex="-1">Welcome to Helio</h2>
    <p class="intro-lead">
      Get good at guitar. Helio listens as you play, checks every string and every note, and tells you what to fix.
    </p>
    <ul class="intro-views">
      <li><strong>Chords</strong> Play each chord as it comes up, against the clock or at your own pace.</li>
      <li><strong>Rhythm</strong> Strum chord progressions in time with a metronome.</li>
      <li><strong>Learn</strong> Barre chords and the major scale, one idea at a time, with the app listening along.</li>
      <li><strong>Tuner</strong> Get in tune before you start.</li>
    </ul>
    <div class="intro-actions">
      <Button variant="primary" data-action="next">Get started</Button>
    </div>
  </section>

  <section class="intro-step" data-step="how" hidden={step !== 'how'} bind:this={steps.how}>
    <h2 tabindex="-1">How it works</h2>
    <ol class="intro-how">
      <li><strong>Something comes up to play</strong>: a chord, with a chart showing where your fingers go, or the next note of a scale.</li>
      <li><strong>Play it.</strong> The app hears which strings ring and which notes you play, and whether any of them buzz.</li>
      <li>
        <strong>Right, and the next one comes straight up.</strong> If not, it tells you what to fix: a string that isn't sounding, a stray or wrong note,
        a buzz.
      </li>
    </ol>
    <p class="hint">Your times, streaks and lessons are saved in this browser, so you can watch yourself get better.</p>
    <div class="intro-actions">
      <Button variant="ghost" data-action="back">Back</Button>
      <Button variant="primary" data-action="next">Next</Button>
    </div>
  </section>

  <section class="intro-step" data-step="mic" hidden={step !== 'mic'} bind:this={steps.mic}>
    <MicStep />
  </section>

  <section class="intro-step" data-step="guitar" hidden={step !== 'guitar'} bind:this={steps.guitar}>
    <GuitarStep />
  </section>

  <section class="intro-step" data-step="ready" hidden={step !== 'ready'} bind:this={steps.ready}>
    <h2 tabindex="-1">You're all set</h2>
    <p class="intro-lead">
      Tune up first, so the app hears the chords you mean to play. Then pick the chords you want to work on and press Start.
    </p>
    <p class="hint" id="introReadyMic" hidden={on || mic.state === 'pending'}>
      {#if mic.state === 'failed'}
        The app can't hear you yet. {mic.error}
      {:else}
        The microphone is still off. It'll turn on when you press Start, or from <span class="icon-word"><Icon name="gear" /> Settings,</span> top right.
      {/if}
    </p>
    <div class="intro-actions">
      <Button data-action="tuner">Tune first</Button>
      <Button variant="primary" data-action="chords">Start practising</Button>
    </div>
    <p class="hint intro-again">You can see this intro again from Settings.</p>
  </section>
</dialog>
