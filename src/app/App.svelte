<!--
  The page: the top bar, the views, Settings and the intro; and what happens page-wide
  (keyboard shortcuts, starting the audio, letting the microphone go while the player is away,
  keeping the screen awake, the theme).
-->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { TIME_STEP } from '../settings/settings.ts';
  import { audio, resumeAudio } from '../common/audio/audio.svelte.ts';
  import { dialogs } from './dialogs.svelte.ts';
  import { routeFrame } from './frames.ts';
  import { intro, welcome } from '../intro/intro.svelte.ts';
  import { live } from '../trainer/live.svelte.ts';
  import { mic } from '../common/audio/mic.svelte.ts';
  import { eachFrame } from '../common/audio/sync.ts';
  import { screenWake } from '../common/wake.ts';
  import { applyTheme } from '../common/theme.ts';
  import { navigation } from './navigation.svelte.ts';
  import { drills } from '../drills/drills.svelte.ts';
  import { rhythm } from '../rhythm/rhythm.svelte.ts';
  import { today } from '../today/today.svelte.ts';
  import { openBlock } from '../today/open.ts';
  import { setShowChart, setTimeLimit } from '../trainer/setup/run-setup.ts';
  import { settings } from '../settings/settings.svelte.ts';
  import { calibrator } from '../settings/timing/calibrator.svelte.ts';
  import { trainer } from '../trainer/trainer.svelte.ts';
  import { tuner } from '../tuner/tuner.svelte.ts';
  import { LESSON_IDS, LESSONS, stopLessons } from '../learn/lessons.ts';
  import IntroDialog from '../intro/IntroDialog.svelte';
  import ToneAlert from '../tone/ToneAlert.svelte';
  import TopBar from './top-bar/TopBar.svelte';
  import LearnView from '../learn/LearnView.svelte';
  import DrillsView from '../drills/DrillsView.svelte';
  import RhythmView from '../rhythm/RhythmView.svelte';
  import TodayBanner from '../today/banner/TodayBanner.svelte';
  import TodayView from '../today/TodayView.svelte';
  import SettingsDialog from '../settings/SettingsDialog.svelte';
  import TapTip from '../ui/tap-tip/TapTip.svelte';
  import TrainerView from '../trainer/TrainerView.svelte';
  import TunerView from '../tuner/TunerView.svelte';

  // Whatever shows the microphone's state follows it (and whether the audio has started).
  $effect(() => {
    void mic.state;
    void audio.running;
    untrack(() => {
      if (!mic.active) live.clear();
      live.refresh();
      if (navigation.view === 'tuner') tuner.reset();
      trainer.refreshNotice();
      intro.micChanged();
    });
  });

  // With Keep awake on, the screen stays on while the page is visible (see wake.ts).
  $effect(() => screenWake.sync(settings.keepAwake));

  $effect(() => applyTheme(settings.theme));

  // The stylesheets lay out the page per view.
  $effect(() => {
    document.body.dataset.view = navigation.view;
  });

  // The chord on screen, and the run's phase, change what the live readout says.
  $effect(() => {
    void trainer.chordId;
    void trainer.attempt;
    untrack(() => live.refresh());
  });

  /** Ends the run under way in any view, saying why. */
  function stopRuns(message: string) {
    if (trainer.running) trainer.stop(message);
    rhythm.stop(message);
    today.stop(message);
    drills.stop(message);
    stopLessons(message);
  }

  /**
   * The player went elsewhere (another window or app, another tab, the screen locked): stop,
   * and let the microphone go, so it isn't held (or its indicator lit) while they're away.
   */
  function leavePage() {
    const message = 'Stopped: the app was in the background.';
    stopRuns(message);
    calibrator.stop(message);
    mic.pause();
  }

  /**
   * The page was clicked or touched, or a key pressed. Browsers keep audio paused until the first
   * of these: it starts then. A screen lock the browser refused, or has let go since, is asked for again.
   */
  function ongesture() {
    resumeAudio();
    screenWake.sync(settings.keepAwake);
  }

  /** The page was hidden, or is back. The browser lets the screen sleep while it's hidden. */
  function onvisibilitychange() {
    screenWake.sync(settings.keepAwake);
    if (document.hidden) leavePage();
    else mic.resume();
  }

  /**
   * T opens and closes the tuner, from any view. Space starts and stops a run; in the Chords view H shows the chart, ↑/↓
   * change the time and → skips; in a lesson with hints H gives one.
   */
  function onkeydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (intro.open) return; // the intro's own buttons only
    const target = event.target;
    const tag = target instanceof Element ? target.tagName : undefined;
    const input = target instanceof HTMLInputElement ? target : null;
    const isRange = input?.type === 'range';
    const typing = tag === 'SELECT' || tag === 'TEXTAREA' || (input !== null && !['range', 'checkbox'].includes(input.type));
    if (typing) return;
    if ((event.key === 't' || event.key === 'T') && !dialogs.settings) {
      if (!event.repeat) navigation.toggleTuner();
      return;
    }
    const activates = tag === 'BUTTON' || input?.type === 'checkbox'; // Space clicks these itself

    const runs = { rhythm, today, drills }; // the views whose runs Space starts and stops
    if (navigation.view in runs && event.code === 'Space' && !dialogs.settings) {
      if (activates) return;
      event.preventDefault();
      runs[navigation.view as keyof typeof runs].toggle();
      return;
    }
    const lesson = navigation.view === 'learn' && navigation.lesson ? LESSONS[navigation.lesson] : null;
    if (lesson && !dialogs.settings) {
      if (event.code === 'Space' && lesson.toggle && !activates) {
        event.preventDefault();
        lesson.toggle();
      } else if ((event.key === 'h' || event.key === 'H') && lesson.hint) lesson.hint();
      return;
    }
    if (navigation.view !== 'trainer' || dialogs.settings) return; // the shortcuts below belong to the trainer

    if (event.code === 'Space') {
      if (activates) return;
      event.preventDefault();
      trainer.toggle();
    } else if (event.key === 'h' || event.key === 'H') {
      setShowChart(!settings.showChart);
    } else if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && !isRange && settings.mode === 'challenge') {
      event.preventDefault();
      const step = event.shiftKey ? 2 * TIME_STEP : TIME_STEP;
      setTimeLimit(settings.timeLimit + (event.key === 'ArrowUp' ? step : -step));
    } else if (event.key === 'ArrowRight' && !isRange) {
      event.preventDefault();
      trainer.skip();
    }
  }

  // After a mouse click, drop focus from buttons and switches so Space keeps meaning start/stop.
  function onpointerup(event: PointerEvent) {
    if (!(event.target instanceof Element && event.target.closest('button, label.switch'))) return;
    setTimeout(() => {
      const active = document.activeElement;
      if (active?.closest('#viewMenu, .dropdown-list')) return; // an open menu or dropdown keeps focus
      if (active instanceof HTMLButtonElement || (active instanceof HTMLInputElement && active.type === 'checkbox')) active.blur();
    }, 0);
  }

  onMount(() => {
    mic.onFrame = routeFrame;
    // Without the microphone nothing can be scored, so a run in progress stops.
    mic.onLost = (message) => {
      stopRuns(message);
      calibrator.stop(message);
    };
    // A timing calibration plays a click of its own: a run under Settings stops, so two never sound at once.
    calibrator.onStart = () => stopRuns('Stopped to calibrate the timing.');
    today.onMoveOn = (block) => (block ? openBlock(block) : navigation.show('today'));
    intro.onFinish = (how) => {
      if (how === 'tuner') navigation.show('tuner');
      else if (how === 'chords') navigation.show('trainer');
    };
    navigation.followHash();

    // The countdown, and the clock for the chord being played.
    const stopDrawing = eachFrame((heard) => {
      trainer.tick(heard);
      today.tick();
      for (const id of LESSON_IDS) LESSONS[id].tick?.();
    });
    welcome();
    return stopDrawing;
  });
</script>

<svelte:document
  onpointerdowncapture={ongesture}
  onkeydowncapture={ongesture}
  ontouchstartcapture={ongesture}
  {onkeydown}
  {onpointerup}
  {onvisibilitychange}
/>
<!-- Another tab, another app or the screen locked hides the page; another window only takes focus. -->
<svelte:window onblur={leavePage} onfocus={() => mic.resume()} onhashchange={() => navigation.followHash()} />

<TopBar onOpenSettings={() => (dialogs.settings = true)} />
<TodayBanner />
<ToneAlert />
<TrainerView />
<RhythmView />
<LearnView />
<TodayView />
<DrillsView />
<TunerView />
<SettingsDialog />
<IntroDialog />
<TapTip />
