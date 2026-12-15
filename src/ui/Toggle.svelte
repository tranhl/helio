<!--
  An on/off toggle in a row of them (.toggles, see controls.css): a word, lit as a pressed chip is
  when on, over a checkbox. Each is on or off by itself, unlike a Segmented's picks.
-->
<script lang="ts">
  interface Props {
    id: string;
    text: string;
    checked: boolean;
    onchange: (checked: boolean) => void;
    /** Said on hover. */
    title?: string;
  }

  let { id, text, checked, onchange, title }: Props = $props();
</script>

<label class="toggle" {title}>
  <input type="checkbox" {id} {checked} onchange={(e) => onchange(e.currentTarget.checked)} /><span>{text}</span>
</label>
