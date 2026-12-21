<!--
  A number, typed or stepped: a field for the number with a minus and a plus either side of it, in
  one box (see stepper.css). Words can come before the number (Fret 5) and a unit after it (120 bpm,
  3×). It is a number field first: any number from `min` to `max` can be typed, to `decimals`
  places, and the buttons move it by `step` from wherever it stands. What is typed is kept on Enter
  or on leaving the field, pulled to the nearer limit when it's past one; Escape puts the old number
  back. Up and Down step it as the buttons do. `editable={false}` leaves the stepping and takes the
  typing away; `disabled` turns the whole control off. It is named by `labelledby`, a label's id, or
  by `label`. `id` is the number's; every other attribute goes on the box.
-->
<script lang="ts">
  import Button from '../button/Button.svelte';
  import Icon from '../icon/Icon.svelte';
  import { tick } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Step } from './stepper.types.ts';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onchange'> {
    value: number;
    min: number;
    max: number;
    /** What a press of a button moves it by. */
    step?: number;
    /** The places after the point it's shown and kept to. */
    decimals?: number;
    /** Words before the number: the Fret of Fret 5. */
    before?: string;
    unit?: string;
    label?: string;
    labelledby?: string;
    less: Step;
    more: Step;
    editable?: boolean;
    disabled?: boolean;
    id?: string;
    /** A number kept: typed or stepped, between the limits, and not the one it had. */
    onchange: (value: number) => void;
  }

  let { value, min, max, step = 1, decimals = 0, before, unit, label, labelledby, less, more, editable = true, disabled = false, id, onchange, class: className, ...attrs }: Props = $props();

  /** What has been typed, till it's kept or dropped. */
  let draft = $state<string | null>(null);
  /** The field has just been entered: a click that did it picks the whole number, to type over. */
  let entered = false;

  const shown = $derived(value.toFixed(decimals));
  const text = $derived(draft ?? shown);
  // A unit in letters stands a space off the number (120 bpm); a sign sits against it (3×).
  const spaced = $derived(unit !== undefined && /^\p{L}/u.test(unit));
  const said = $derived(`${before ? `${before} ` : ''}${shown}${spaced ? ' ' : ''}${unit ?? ''}`);
  // The room kept for it, in digits: its longest number with its words, so the box holds its width as the number changes.
  const most = $derived(said.length - shown.length + Math.max(min.toFixed(decimals).length, max.toFixed(decimals).length));

  /** The number typed, if it is one. A comma is a point, as some keyboards have it. */
  function typed(): number | null {
    const entry = draft?.trim().replace(',', '.') ?? '';
    return entry !== '' && Number.isFinite(Number(entry)) ? Number(entry) : null;
  }

  /** Keeps a number: to the places shown, and no further than a limit. */
  function keep(number: number) {
    draft = null;
    const next = Math.min(max, Math.max(min, Number(number.toFixed(decimals))));
    if (next !== value) onchange(next);
  }

  /** A step from the number as it stands, typed or not. */
  const stepBy = (by: number) => keep((typed() ?? value) + by);

  function onkeydown(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
    entered = false;
    if (event.key === 'Enter') event.currentTarget.blur(); // kept as the field is left
    else if (event.key === 'Escape' && draft !== null) {
      event.preventDefault(); // a dialog it's in stays open
      draft = null;
      const field = event.currentTarget;
      void tick().then(() => field.select()); // the old number, picked again to type over
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      stepBy(event.key === 'ArrowUp' ? step : -step);
    }
  }
</script>

<div class={['stepper', className]} role="group" aria-label={label} aria-labelledby={labelledby} {...attrs}>
  <Button icon id={less.id} aria-label={less.label} title={less.title} disabled={disabled || value <= min} onclick={() => stepBy(-step)}><Icon name="minus" /></Button>
  <label class="stepper-value" style:--most={most}>
    {#if before}<span>{before}</span>{/if}
    <span class="stepper-figure">
      <input
        {id}
        class="stepper-number"
        type="text"
        role="spinbutton"
        inputmode={min < 0 ? 'text' : decimals > 0 ? 'decimal' : 'numeric'}
        autocomplete="off"
        enterkeyhint="done"
        aria-label={label}
        aria-labelledby={labelledby}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={said}
        style:--digits={Math.max(1, text.length)}
        value={text}
        readonly={!editable}
        {disabled}
        onfocus={(event) => {
          entered = true;
          event.currentTarget.select();
        }}
        onclick={(event) => {
          if (entered) event.currentTarget.select();
          entered = false;
        }}
        onbeforeinput={(event) => {
          if (event.data && /[^\d.,-]/.test(event.data)) event.preventDefault(); // a number's own characters only
        }}
        oninput={(event) => (draft = event.currentTarget.value)}
        onblur={() => {
          const number = typed();
          if (number === null) draft = null;
          else keep(number);
        }}
        {onkeydown}
      />{#if unit && !spaced}<span>{unit}</span>{/if}
    </span>
    {#if unit && spaced}<span>{unit}</span>{/if}
  </label>
  <Button icon id={more.id} aria-label={more.label} title={more.title} disabled={disabled || value >= max} onclick={() => stepBy(step)}><Icon name="plus" /></Button>
</div>
