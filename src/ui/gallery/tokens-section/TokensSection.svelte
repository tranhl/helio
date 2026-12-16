<!--
  The gallery's colours: every variable base.css sets, each drawn in the theme showing, with its
  value in both; the flat shadows and the two fonts; and the pairs the palette holds to a contrast,
  each with its ratio in the theme showing (the same as contrast.test.ts checks).
-->
<script lang="ts">
  import Specimen from '../specimen/Specimen.svelte';
  import baseCss from '../../base.css?raw';
  import { PAIRS, groundName, ratio, themes } from '../../contrast.ts';
  import type { Pair } from '../../contrast.types.ts';
  import type { Theme } from '../../../settings/settings.types.ts';

  let { theme }: { theme: Theme } = $props();

  const palettes = themes(baseCss);
  const names = Object.keys(palettes.dark);
  const isColour = (value: string) => /^(#|rgba?\()/.test(value);
  const colours = names.filter((name) => isColour(palettes.dark[name]));
  const ground = (pair: Pair) => (typeof pair.ground === 'string' ? pair.ground : pair.ground.over);
</script>

<section class="gallery-section" id="colours" aria-labelledby="coloursTitle">
  <h2 id="coloursTitle">Colours</h2>
  <p class="hint">
    The variables in base.css, the same names in both themes, each swatch drawn in the theme showing.
  </p>
  <div class="specimens">
    {#each colours as name (name)}
      <Specimen label="--{name}">
        <span class="swatch" data-token={name}>
          <span class="swatch-chip" style:background="var(--{name})"></span>
          <span class="note">dark {palettes.dark[name]}</span>
          <span class="note">light {palettes.light[name]}</span>
        </span>
      </Specimen>
    {/each}
    <Specimen label="--lift: a raised thing's flat shadow">
      <span class="lift-sample" style:box-shadow="var(--lift)"></span>
    </Specimen>
    <Specimen label="--lift-accent: the hero card's">
      <span class="lift-sample" style:box-shadow="var(--lift-accent)"></span>
    </Specimen>
    <Specimen label="--font-display: titles and figures">
      <span style:font-family="var(--font-display)" style:font-size="28px" style:font-weight="700">Helio 128 bpm</span>
    </Specimen>
    <Specimen label="--font-ui: everything else">
      <span style:font-family="var(--font-ui)">The quick brown fox, 0123456789</span>
    </Specimen>
  </div>

  <h3 class="sub-head">Pairs the palette holds, in this theme</h3>
  <div class="specimens">
    {#each PAIRS as pair, i (i)}
      <Specimen label="{pair.ink} on {groundName(pair.ground)}, for {pair.why}">
        <span class="pair-sample" style:color="var(--{pair.ink})" style:background="var(--{ground(pair)})">
          <span
            class="pair-sample"
            style:border="none"
            style:background={typeof pair.ground === 'string' ? 'transparent' : `var(--${pair.ground.tint})`}>Aa</span
          >
        </span>
        <span class="facts"><span><b>{ratio(palettes[theme], pair).toFixed(1)}</b>:1</span> <span>at least <b>{pair.floor}</b></span></span>
      </Specimen>
    {/each}
  </div>
</section>
