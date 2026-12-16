<!--
  The component gallery (ui.html): every component and shared class in the library, in each state
  it's drawn in, the colours and the type. A bar picks the theme, and whether to show both themes
  side by side or the page at a phone's width; those two show the gallery itself in frames, each
  frame a page of its own (?frame) in its own theme. Nothing here is saved.
-->
<script lang="ts">
  import Segmented from '../segmented/Segmented.svelte';
  import TapTip from '../tap-tip/TapTip.svelte';
  import ButtonsSection from './buttons-section/ButtonsSection.svelte';
  import CardsSection from './cards-section/CardsSection.svelte';
  import ControlsSection from './controls-section/ControlsSection.svelte';
  import IconsSection from './icons-section/IconsSection.svelte';
  import TokensSection from './tokens-section/TokensSection.svelte';
  import TypeSection from './type-section/TypeSection.svelte';
  import { applyTheme } from '../../common/theme.ts';
  import type { GalleryView } from './gallery.types.ts';
  import type { Theme } from '../../settings/settings.types.ts';

  const PHONE_WIDTH = 390;
  const THEMES: { value: Theme; label: string }[] = [
    { value: 'dark', label: 'Dark' },
    { value: 'light', label: 'Light' },
  ];
  const VIEWS: { value: GalleryView; label: string }[] = [
    { value: 'page', label: 'Page' },
    { value: 'both', label: 'Both themes' },
    { value: 'phone', label: 'Phone' },
  ];
  const params = new URLSearchParams(location.search);
  const framed = params.has('frame');
  let theme = $state<Theme>(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  let view = $state<GalleryView>('page');

  const frameUrl = (frameTheme: Theme) => `?frame&theme=${frameTheme}`;

  function pickTheme(picked: Theme) {
    theme = picked;
    applyTheme(picked);
  }
</script>

<TapTip />
<div class={['gallery', { framed }]} data-view={view}>
  {#if !framed}
    <header class="gallery-bar">
      <h1 class="gallery-title">Helio components</h1>
      <Segmented
        id="galleryTheme"
        aria-label="Theme"
        options={THEMES}
        value={theme}
        disabled={view === 'both'}
        onpick={pickTheme}
      />
      <Segmented
        id="galleryView"
        aria-label="Show"
        options={VIEWS}
        value={view}
        onpick={(picked) => (view = picked)}
      />
    </header>
  {/if}
  {#if view === 'both'}
    <div class="gallery-frames">
      <iframe title="Dark theme" src={frameUrl('dark')}></iframe>
      <iframe title="Light theme" src={frameUrl('light')}></iframe>
    </div>
  {:else if view === 'phone'}
    <div class="gallery-frames">
      <iframe title="At a phone's width" src={frameUrl(theme)} style:width="{PHONE_WIDTH}px"></iframe>
    </div>
  {:else}
    <main class="gallery-page">
      <nav class="gallery-nav facts" aria-label="Sections">
        <a href="#colours">Colours</a>
        <a href="#type">Type</a>
        <a href="#buttons">Buttons</a>
        <a href="#controls">Controls</a>
        <a href="#cards">Cards and figures</a>
        <a href="#icons">Icons</a>
      </nav>
      <TokensSection {theme} />
      <TypeSection />
      <ButtonsSection />
      <ControlsSection />
      <CardsSection />
      <IconsSection />
    </main>
  {/if}
</div>
