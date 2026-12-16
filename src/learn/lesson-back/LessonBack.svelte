<!-- The way back from a lesson to its path, above the lesson's title (see lesson-back.css): `href` is the path's, the barre chords' or the major scale's. -->
<script lang="ts">
  import Button from '../../ui/button/Button.svelte';

  interface Props {
    href: string;
  }

  let { href }: Props = $props();
</script>

<Button variant="ghost" small class="lesson-back" {href} id="lessonBack">
  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" /></svg>All lessons
</Button>
