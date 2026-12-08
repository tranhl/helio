<!-- The legend for the colours a strum is graded in: on the lane, in the results and in History. -->
<script lang="ts">
  import { CLOSE, TIGHT } from './rhythm.ts';
  import { ms } from './text.ts';
  import Legend from '../common/Legend.svelte';
  import type { LegendGroup } from '../common/legend.types.ts';

  let { id }: { id: string } = $props();

  const groups: LegendGroup[] = [
    {
      label: 'How each strum went',
      items: [
        { swatch: 'tight', text: `Within ${ms(TIGHT)}` },
        { swatch: 'close', text: `Within ${ms(CLOSE)}` },
        { swatch: 'late', text: 'Early or late' },
        { swatch: 'missed', text: 'Missed' },
      ],
    },
  ];
</script>

<Legend {id} {groups} />
