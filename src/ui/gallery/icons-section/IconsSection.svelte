<!--
  The gallery's icons: every one in icons.ts by name, IconText's icons in a line of words, Check,
  Logo, TapTip's tip for a title on a touch screen, and a burst of confetti.
-->
<script lang="ts">
  import Button from '../../button/Button.svelte';
  import Check from '../../check/Check.svelte';
  import Icon from '../../icon/Icon.svelte';
  import IconText from '../../icon-text/IconText.svelte';
  import Logo from '../../logo/Logo.svelte';
  import Specimen from '../specimen/Specimen.svelte';
  import { confetti } from '../../confetti/confetti.ts';
  import { ICONS } from '../../icon/icons.ts';
  import type { IconName } from '../../icon/icons.types.ts';

  const names = Object.keys(ICONS) as IconName[];
</script>

<section class="gallery-section" id="icons" aria-labelledby="iconsTitle">
  <h2 id="iconsTitle">Icons</h2>
  <p class="hint">Marks, arrows and dots are drawn, never typed as symbols: an Icon by its name, in the text's colour and as big as its text.</p>
  <div class="specimens">
    <Specimen label="Icon: each in icons.ts" component="Icon" wide>
      <div class="icon-grid">
        {#each names as name (name)}
          <span class="icon-cell"><Icon {name} /><code>{name}</code></span>
        {/each}
      </div>
    </Specimen>
    <Specimen label="Icon with a label: the only thing that says it" component="Icon">
      <Icon name="check" label="Done" />
    </Specimen>
    <Specimen label="IconText: icons named in braces, each kept with its word" component="IconText">
      <p class="narrow"><IconText text="Try again from {'{gear}'} Settings, or press {'{play}'} Preview to hear it first." /></p>
    </Specimen>
    <Specimen label="Check: something played or done" component="Check">
      <span style:color="var(--good)"><Check /></span><span>Done</span>
    </Specimen>
    <Specimen label="Logo, here 48 px" component="Logo">
      <Logo class="logo-sample" />
    </Specimen>
    <Specimen label="TapTip: on a touch screen, a tap on this shows its title in a tip" component="TapTip">
      <span title="A title, shown on hover with a mouse, or in a tip on a tap">Tap or hover here</span>
    </Specimen>
    <Specimen label="confetti(): a burst over the page, for something finished">
      <Button onclick={() => confetti()}>Throw confetti</Button>
    </Specimen>
  </div>
</section>
