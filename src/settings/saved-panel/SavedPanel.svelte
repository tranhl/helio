<!-- A side panel (see ui/side-panel/SidePanel.svelte) whose fold is kept in Settings, so it stays as it was left across a reload. -->
<script lang="ts">
  import SidePanel from '../../ui/side-panel/SidePanel.svelte';
  import { settings, updateSettings } from '../settings.svelte.ts';
  import type { Snippet } from 'svelte';
  import type { SidePanel as Panel } from '../settings.types.ts';

  let { panel, head, children, class: className = '' }: { panel: Panel; head: Snippet; children: Snippet; class?: string } = $props();

  const open = $derived(!settings.collapsed.includes(panel));

  function setOpen(isOpen: boolean) {
    if (isOpen === open) return;
    updateSettings({ collapsed: isOpen ? settings.collapsed.filter((p) => p !== panel) : [...settings.collapsed, panel] });
  }
</script>

<SidePanel {panel} class={className} {head} {children} bind:open={() => open, setOpen} />
