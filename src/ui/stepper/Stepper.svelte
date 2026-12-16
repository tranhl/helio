<!--
  A value stepped down and up by the buttons either side of it, a minus and a plus (see Step). The
  value between them is the children: an output, or a field to type it in. Every other attribute
  goes on the stepper: a group's role and what labels it, a class.
-->
<script lang="ts">
  import Button from '../button/Button.svelte';
  import Icon from '../icon/Icon.svelte';
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Step } from './stepper.types.ts';

  interface Props extends HTMLAttributes<HTMLDivElement> {
    less: Step;
    more: Step;
    children: Snippet;
  }

  let { less, more, children, class: className, ...attrs }: Props = $props();
</script>

<div class={['stepper', className]} {...attrs}>
  <Button icon id={less.id} aria-label={less.label} title={less.title} disabled={less.disabled} onclick={less.onclick}><Icon name="minus" /></Button>
  {@render children()}
  <Button icon id={more.id} aria-label={more.label} title={more.title} disabled={more.disabled} onclick={more.onclick}><Icon name="plus" /></Button>
</div>
