<!--
  A short button in a row of them (see chip.css), a chord or a shape to put in or leave out of a
  run: `pressed` says which, filled in when it's in. Without `pressed` it does a thing once, as a
  preset does; `preset` draws it smaller.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLButtonAttributes, 'aria-pressed'> {
    pressed?: boolean;
    preset?: boolean;
    children: Snippet;
  }

  let { pressed, preset = false, class: className, children, ...attrs }: Props = $props();
</script>

<button type="button" class={['chip', preset && 'preset', className]} aria-pressed={pressed === undefined ? undefined : pressed ? 'true' : 'false'} {...attrs}
  >{@render children()}</button
>
