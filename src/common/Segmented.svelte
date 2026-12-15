<!--
  A row of buttons, one per option ({ value, label, ariaLabel?, icon?, title? }), with the one
  picked pressed. An option with an icon shows it in place of its label, which names the button;
  one with a title says it on hover.
-->
<script lang="ts" generics="T">
  import Icon from './Icon.svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import type { IconName } from './icons.types.ts';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    options: { value: T; label: string; ariaLabel?: string; icon?: IconName; title?: string }[];
    value: T;
    onpick: (value: T) => void;
    disabled?: boolean;
    class?: string;
  }

  let { options, value, onpick, disabled = false, class: className = '', ...attrs }: Props = $props();
</script>

<div class="segmented {className}" role="group" {...attrs}>
  {#each options as option (option.value)}
    <button
      type="button"
      data-value={String(option.value)}
      aria-pressed={String(option.value) === String(value) ? 'true' : 'false'}
      aria-label={option.icon ? option.label : option.ariaLabel}
      title={option.title}
      {disabled}
      onclick={() => onpick(option.value)}>{#if option.icon}<Icon name={option.icon} />{:else}{option.label}{/if}</button
    >
  {/each}
</div>
