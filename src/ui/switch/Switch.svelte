<!--
  An on/off switch: a checkbox drawn as a track and its knob (see switch.css), and after it what
  it says, words and an icon. It's named by those words, or by what `labelledby` points to.
  `onchange` hears it turned on or off.
-->
<script lang="ts">
  import Icon from '../icon/Icon.svelte';
  import type { ClassValue } from 'svelte/elements';
  import type { IconName } from '../icon/icons.types.ts';

  interface Props {
    id: string;
    checked: boolean;
    onchange: (checked: boolean) => void;
    disabled?: boolean;
    /** The id of what names it, where its own words don't. */
    labelledby?: string;
    describedby?: string;
    text?: string;
    icon?: IconName;
    /** Said on hover. */
    title?: string;
    class?: ClassValue;
  }

  let { id, checked, onchange, disabled = false, labelledby, describedby, text, icon, title, class: className }: Props = $props();
</script>

<label class={['switch', className]} {title}>
  <input
    type="checkbox"
    role="switch"
    {id}
    aria-labelledby={labelledby}
    aria-describedby={describedby}
    {checked}
    {disabled}
    onchange={(e) => onchange(e.currentTarget.checked)}
  /><span class="track"></span>{#if text !== undefined}<span>{text}</span>{/if}{#if icon}<Icon name={icon} />{/if}
</label>
