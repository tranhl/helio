<!--
  A path's start card (see path.css): a lesson to start with, its number, title and line, a
  sketch of its idea in chips, then Start, or with the lesson done, Done and Revisit. The path
  says whether it stands out and whether Start is the main button.
-->
<script lang="ts">
  import Check from '../../../ui/check/Check.svelte';
  import Button from '../../../ui/button/Button.svelte';
  import type { Snippet } from 'svelte';

  interface Props {
    no: number;
    id: string;
    titleId: string;
    openId: string;
    doneId?: string;
    title: string;
    text: string;
    href: string;
    done: boolean;
    featured: boolean;
    /** Whether Start is the main button. */
    primary: boolean;
    chips: Snippet;
  }

  let { no, id, titleId, openId, doneId, title, text, href, done, featured, primary, chips }: Props = $props();
</script>

<section class="start-here" class:featured {id} aria-labelledby={titleId}>
  <span class="step-no" class:done aria-hidden="true">{no}</span>
  <div class="start-text">
    <h2 id={titleId}>{title}</h2>
    <p>{text}</p>
  </div>
  <div class="slide-chips" aria-hidden="true">
    {@render chips()}
  </div>
  {#if done}
    <span class="lesson-status good" id={doneId}><Check />Done</span>
    <Button {href} id={openId}>Revisit</Button>
  {:else}
    <Button variant={primary ? 'primary' : undefined} {href} id={openId}>Start</Button>
  {/if}
</section>
