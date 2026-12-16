<!-- The top bar: the app's name, the menu that switches views (ViewMenu), the keys or, in a lesson, the way back to its path, and the theme, Tuner and Settings buttons. -->
<script lang="ts">
  import { LESSONS, PATHS } from '../../learn/lessons.ts';
  import { navigation } from '../navigation.svelte.ts';
  import { mic } from '../../common/audio/mic.svelte.ts';
  import { settings, updateSettings } from '../../settings/settings.svelte.ts';
  import Icon from '../../ui/icon/Icon.svelte';
  import Logo from '../../ui/logo/Logo.svelte';
  import Button from '../../ui/button/Button.svelte';
  import ViewMenu from './view-menu/ViewMenu.svelte';

  interface Props {
    onOpenSettings: () => void;
  }

  let { onOpenSettings }: Props = $props();

  const failed = $derived(mic.state === 'failed');
  const tuning = $derived(navigation.view === 'tuner');
  const otherTheme = $derived(settings.theme === 'dark' ? 'light' : 'dark');
  // In a lesson, the way back to the Learn path stands where the Chords view's keys do.
  const lesson = $derived(navigation.view === 'learn' && navigation.lesson ? LESSONS[navigation.lesson] : null);
</script>

<header class="topbar">
  <div class="brand">
    <Logo class="logo" />
    <span>Helio</span>
  </div>
  <ViewMenu />
  {#if lesson}
    <a class="crumb" id="lessonCrumb" href={PATHS[lesson.path].href}>{PATHS[lesson.path].name} <span aria-hidden="true">/</span> {lesson.crumb}</a>
  {:else}
    <p class="keys">
      <kbd>Space</kbd> start / stop <span class="sep"></span> <kbd>H</kbd> chart <span class="sep"></span>
      <kbd><Icon name="arrow-up" label="Up" /></kbd><kbd><Icon name="arrow-down" label="Down" /></kbd> time <span class="sep"></span>
      <kbd><Icon name="arrow-right" label="Right" /></kbd> skip (practice)
    </p>
  {/if}
  <div class="top-actions">
    <!-- Named for what a press does; it shows the theme it switches to. -->
    <Button
      variant="ghost"
      icon
      class="theme-btn"
      id="themeBtn"
      aria-label="Switch to {otherTheme} theme"
      title="Switch to {otherTheme} theme"
      onclick={() => updateSettings({ theme: otherTheme })}
    >
      <Icon name={otherTheme === 'light' ? 'sun' : 'moon'} />
    </Button>
    <Button
      variant="ghost"
      icon
      class="tuner-btn"
      id="tunerBtn"
      aria-label="Tuner"
      aria-pressed={tuning ? 'true' : 'false'}
      aria-keyshortcuts="T"
      title={tuning ? 'Close the tuner (T)' : 'Tuner (T)'}
      onclick={() => navigation.toggleTuner()}
    >
      <!-- A tuning fork. -->
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 2.5v8a4 4 0 0 0 8 0v-8" stroke-width="3" />
        <path d="M12 14.5v7.5" stroke-width="3.4" />
      </svg>
    </Button>
    <Button
      variant="ghost"
      icon
      class={['settings-btn', { alert: failed }]}
      id="settingsBtn"
      aria-label={failed ? 'Settings: the microphone is off' : 'Settings'}
      aria-haspopup="dialog"
      title="Settings"
      onclick={onOpenSettings}
    >
      <Icon name="gear" />
    </Button>
  </div>
</header>
