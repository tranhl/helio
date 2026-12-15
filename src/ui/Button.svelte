<!--
  The app's button (.btn, see buttons.css): plain, or primary or ghost (see ButtonVariant); small;
  and icon, a square holding only an icon, named by its aria-label. Given an href it's a link drawn
  as a button. A button is type="button" unless it says otherwise. Every other attribute goes on
  the element, and `element` binds it, for focus or its place on screen.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ClassValue, HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
  import type { ButtonVariant } from './button.types.ts';

  interface Look {
    variant?: ButtonVariant;
    small?: boolean;
    icon?: boolean;
    class?: ClassValue;
    element?: HTMLElement;
    children?: Snippet;
  }

  type Props = Look & ((Omit<HTMLAnchorAttributes, keyof Look> & { href: string }) | (Omit<HTMLButtonAttributes, keyof Look> & { href?: undefined }));

  let { variant, small = false, icon = false, class: className, element = $bindable(), children, ...attrs }: Props = $props();
</script>

{#if attrs.href === undefined}
  <button type="button" {...attrs} class={['btn', variant, small && 'small', icon && 'icon', className]} bind:this={element}>{@render children?.()}</button>
{:else}
  <a {...attrs} class={['btn', variant, small && 'small', icon && 'icon', className]} bind:this={element}>{@render children?.()}</a>
{/if}
