<!--
  The menu that switches views (see view-menu.css): a button naming the view, opening a menu of
  them all. The arrow keys open it and move through it, Escape and Tab close it, as does a press
  outside it.
-->
<script lang="ts">
  import { flushSync } from 'svelte';
  import { VIEWS, navigation } from '../../navigation.svelte.ts';
  import type { MenuView } from '../../navigation.types.ts';

  const ITEMS = {
    today: { id: 'tabToday', name: 'Today' },
    drills: { id: 'tabDrills', name: 'Drills' },
    trainer: { id: 'tabTrainer', name: 'Chords' },
    rhythm: { id: 'tabRhythm', name: 'Rhythm' },
    learn: { id: 'tabLearn', name: 'Learn' },
  };

  let open = $state(false);
  let wrap: HTMLElement;
  let button: HTMLButtonElement;
  const items = $state<Partial<Record<MenuView, HTMLButtonElement>>>({}); // each view's menu item

  function openMenu(focus: MenuView = navigation.menuView) {
    flushSync(() => (open = true)); // the menu shows before focus moves into it
    items[focus]?.focus();
  }

  function closeMenu(refocus = true) {
    if (!open) return;
    open = false;
    if (refocus) button.focus();
  }

  function pick(view: MenuView) {
    closeMenu();
    // From the tuner, even the menu's own view; from a lesson, Learn goes back to the path.
    if (view !== navigation.view || navigation.lesson) navigation.show(view);
  }

  function onButtonKey(event: KeyboardEvent) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    event.stopPropagation(); // not the trainer's time keys
    openMenu(event.key === 'ArrowUp' ? VIEWS.at(-1) : navigation.menuView);
  }

  function onMenuKey(event: KeyboardEvent) {
    event.stopPropagation(); // the views' own shortcuts don't apply in the menu
    if (event.key === 'Tab') return closeMenu(); // and focus moves on from the button
    if (event.key === 'Escape') {
      event.preventDefault();
      return closeMenu();
    }
    const list = VIEWS.map((view) => items[view]);
    const at = list.findIndex((item) => item === document.activeElement);
    const moves: Partial<Record<string, number>> = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: list.length - 1 };
    const to = moves[event.key];
    if (to === undefined) return; // Enter and Space click the item
    event.preventDefault();
    list[(to + list.length) % list.length]?.focus();
  }
</script>

<svelte:document
  onpointerdown={(event) => {
    if (!(event.target instanceof Node && wrap.contains(event.target))) closeMenu(false);
  }}
/>

<nav class="view-menu" id="viewMenuWrap" aria-label="View" bind:this={wrap}>
  <button
    type="button"
    class="view-btn"
    id="viewBtn"
    aria-haspopup="menu"
    aria-expanded={open ? 'true' : 'false'}
    aria-controls="viewMenu"
    bind:this={button}
    onclick={() => (open ? closeMenu() : openMenu())}
    onkeydown={onButtonKey}
  >
    <span id="viewName">{ITEMS[navigation.menuView].name}</span>
    <svg class="chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg>
  </button>
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <div
    class="view-list"
    id="viewMenu"
    role="menu"
    aria-labelledby="viewBtn"
    hidden={!open}
    onkeydown={onMenuKey}
    onfocusout={(event) => {
      if (!(event.relatedTarget instanceof Node && wrap.contains(event.relatedTarget))) closeMenu(false);
    }}
  >
    {#each VIEWS as view (view)}
      <button
        type="button"
        role="menuitemradio"
        id={ITEMS[view].id}
        data-view={view}
        aria-checked={navigation.menuView === view ? 'true' : 'false'}
        tabindex="-1"
        bind:this={items[view]}
        onclick={() => pick(view)}
      >
        <span class="view-item-name">{ITEMS[view].name}</span>
      </button>
    {/each}
  </div>
</nav>
