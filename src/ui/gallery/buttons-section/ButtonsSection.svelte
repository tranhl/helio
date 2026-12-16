<!-- The gallery's buttons: Button in each variant and state, the Start button a tool runs from, and LinkButton. -->
<script lang="ts">
  import Button from '../../button/Button.svelte';
  import Icon from '../../icon/Icon.svelte';
  import LinkButton from '../../link-button/LinkButton.svelte';
  import Specimen from '../specimen/Specimen.svelte';
  import StartButton from '../../start-button/StartButton.svelte';

  let running = $state(false);
</script>

<section class="gallery-section" id="buttons" aria-labelledby="buttonsTitle">
  <h2 id="buttonsTitle">Buttons</h2>
  <div class="specimens">
    <Specimen label="Button" component="Button">
      <Button>Calibrate</Button>
    </Specimen>
    <Specimen label="Button variant primary: the one thing to do" component="Button">
      <Button variant="primary">Start the lesson</Button>
    </Specimen>
    <Specimen label="Button variant ghost: quieter, and pressed" component="Button">
      <Button variant="ghost">Preview</Button>
      <Button variant="ghost" aria-pressed="true">Pressed</Button>
    </Specimen>
    <Specimen label="Button small, as a card's actions" component="Button">
      <Button variant="ghost" small>Export</Button>
      <Button variant="ghost" small>Clear</Button>
    </Specimen>
    <Specimen label="Button icon: an icon alone, named by aria-label" component="Button">
      <Button icon aria-label="Settings"><Icon name="gear" /></Button>
      <Button icon aria-label="Close"><Icon name="cross" /></Button>
    </Specimen>
    <Specimen label="Button disabled" component="Button">
      <Button disabled>Calibrate</Button>
      <Button variant="primary" disabled>Start the lesson</Button>
      <Button variant="ghost" disabled>Preview</Button>
    </Specimen>
    <Specimen label="Button with an href: a link drawn as a button" component="Button">
      <Button href="#buttons">Back to the top of Buttons</Button>
    </Specimen>
    <Specimen label="Button with long words, in a narrow place" component="Button">
      <div class="narrow"><Button variant="primary">Play the walk again from the first fret</Button></div>
    </Specimen>
    <Specimen label="StartButton: press it to see it running" component="StartButton StartIcon">
      <StartButton {running} onclick={() => (running = !running)} />
    </Specimen>
    <Specimen label="StartButton running: Stop steps back" component="StartButton StartIcon">
      <StartButton running />
    </Specimen>
    <Specimen label="StartButton counting in, the count for its icon" component="StartButton StartIcon">
      <StartButton running countdown={{ count: 3, left: 0.6 }} />
    </Specimen>
    <Specimen label="StartButton with its own words, no key cap, and disabled" component="StartButton StartIcon">
      <StartButton running={false} label="Again" />
      <StartButton running={false} spaceKey={false} disabled />
    </Specimen>
    <Specimen label="LinkButton, and disabled" component="LinkButton">
      <LinkButton>All</LinkButton>
      <LinkButton>Reset</LinkButton>
      <LinkButton disabled>Add a bar</LinkButton>
    </Specimen>
  </div>
</section>
