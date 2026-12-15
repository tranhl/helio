<!--
  An icon from icons.ts, in the text's colour and as big as its text unless styled. Hidden from
  screen readers, as the words beside it say what it means; given a `label`, it's an image
  with that name, for when it's the only thing that says it.
-->
<script lang="ts">
  import { ICONS } from './icons.ts';
  import type { IconName } from './icons.types.ts';

  interface Props {
    name: IconName;
    label?: string;
    class?: string;
  }

  let { name, label, class: className = '' }: Props = $props();
</script>

<svg
  class={['icon', `icon-${name}`, className]}
  viewBox="0 0 24 24"
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : 'true'}>{@html ICONS[name]}</svg
>
