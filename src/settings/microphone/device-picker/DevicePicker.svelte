<!-- Which input to listen to, once the microphone is on. -->
<script lang="ts">
  import { mic } from '../../../common/audio/mic.svelte.ts';
  import Dropdown from '../../../ui/dropdown/Dropdown.svelte';

  interface Props {
    id: string;
    /** The id of what names it. */
    labelledby: string;
  }

  let { id, labelledby }: Props = $props();
</script>

<Dropdown {id} {labelledby} value={mic.deviceId} options={mic.devices.map((device) => ({ value: device.deviceId, label: device.label }))} onpick={(deviceId) => mic.request(deviceId)} />
