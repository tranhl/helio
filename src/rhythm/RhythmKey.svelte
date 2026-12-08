<!-- The legend for the colours a strum is graded in: on the lane, in the results and in History. -->
<script lang="ts">
  import { CLOSE, TIGHT } from './rhythm.ts';
  import { ms } from './text.ts';

  let { id }: { id?: string } = $props();
</script>

<ul class="key-row rhythm-key" {id} aria-label="How each strum went">
  <li><span class="key-swatch tight" aria-hidden="true"></span>Within {ms(TIGHT)}</li>
  <li><span class="key-swatch close" aria-hidden="true"></span>Within {ms(CLOSE)}</li>
  <li><span class="key-swatch late" aria-hidden="true"></span>Early or late</li>
  <li><span class="key-swatch missed" aria-hidden="true"></span>Missed</li>
</ul>
