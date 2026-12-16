<!--
  The gallery's cards and figures: Card plain, with a head, and the hero; SidePanel, and the
  FoldChevron it folds at; Stat and the hero stat; Badge; ProgressBar; Countdown; Legend, as a key
  and as an explainer; TrendChart; and RunsCard, a History card's frame.
-->
<script lang="ts">
  import Badge from '../../badge/Badge.svelte';
  import Button from '../../button/Button.svelte';
  import Card from '../../card/Card.svelte';
  import Countdown from '../../countdown/Countdown.svelte';
  import FoldChevron from '../../fold-chevron/FoldChevron.svelte';
  import Legend from '../../legend/Legend.svelte';
  import LinkButton from '../../link-button/LinkButton.svelte';
  import ProgressBar from '../../progress-bar/ProgressBar.svelte';
  import RunsCard from '../../runs-card/RunsCard.svelte';
  import SidePanel from '../../side-panel/SidePanel.svelte';
  import Specimen from '../specimen/Specimen.svelte';
  import Stat from '../../stat/Stat.svelte';
  import TrendChart from '../../trend-chart/TrendChart.svelte';
  import type { LegendGroup } from '../../legend/legend.types.ts';
  import type { TrendColumn } from '../../trend-chart/trend-chart.types.ts';

  const TIMING: LegendGroup = {
    label: 'Timing',
    items: [
      { swatch: 'tight', text: 'Within 30 ms' },
      { swatch: 'close', text: 'Within 60 ms' },
      { swatch: 'late', text: 'Early or late' },
      { swatch: 'wrong', text: 'Wrong note' },
      { swatch: 'missed', text: 'Not heard' },
    ],
  };

  const TREND: TrendColumn[] = [2.4, 2.1, 2.2, 1.8, 1.6, 1.4].map((seconds, i) => ({
    value: `${seconds} s`,
    label: 'per change',
    height: seconds / 3,
    facts: [`run ${i + 1}`],
  }));
</script>

<section class="gallery-section" id="cards" aria-labelledby="cardsTitle">
  <h2 id="cardsTitle">Cards and figures</h2>
  <div class="specimens">
    <Specimen label="Card with a head: its title, and what acts on it at the right" component="Card" wide>
      <Card aria-labelledby="galleryCardTitle" style="width: 100%">
        {#snippet head()}
          <h2 id="galleryCardTitle">History</h2>
          <span class="facts"><Button variant="ghost" small>Export</Button> <Button variant="ghost" small>Clear</Button></span>
        {/snippet}
        <p class="hint">A card's body comes under its head.</p>
      </Card>
    </Specimen>
    <Specimen label="Card hero: each view's main card" component="Card" wide>
      <Card hero aria-label="A hero card" style="width: 100%">
        <p>The stage: the exercise being played, and Start.</p>
      </Card>
    </Specimen>
    <Specimen label="SidePanel: folds to its head; the app keeps each panel's fold in Settings (SavedPanel)" component="SidePanel" wide>
      <div style:width="100%">
        <SidePanel panel="example">
          {#snippet head()}<h2>Chords</h2>
            <span class="hint">3 picked</span>{/snippet}
          <div class="chips"><LinkButton>All</LinkButton></div>
        </SidePanel>
      </div>
    </Specimen>
    <Specimen label="FoldChevron: a fold's, pointing on while it's closed and down once it's open; SidePanel's, and This run's in Drills, a fold a time through" component="FoldChevron">
      <details class="fold-sample"><summary><FoldChevron />Closed</summary></details>
      <details class="fold-sample" open><summary><FoldChevron />Open</summary></details>
    </Specimen>
    <Specimen label="Stat: a figure and what it counts" component="Stat" wide>
      <div class="stat-row">
        <Stat id="galleryAccuracy" value="92%" label="Accuracy" />
        <Stat value="12/13" label="Right" />
        <Stat value="1.4 s" label="Average change, last 10 runs" />
      </div>
    </Specimen>
    <Specimen label="Stat hero: a run's result, with a note in its label and how it moved" component="Stat" wide>
      <div class="stat-row">
        <Stat hero value="80%" label="4 of 5 right" />
        <Stat hero value="1.8 s" label="average change" note="misses count as 4.0 s" delta={{ text: '0.2 s faster than last run', good: true }} />
        <Stat hero value="2" label="best streak" delta={{ text: 'as last run' }} />
      </div>
    </Specimen>
    <Specimen label="Badge, on (listening), and with more words" component="Badge">
      <Badge>Off</Badge>
      <Badge on>Listening</Badge>
      <Badge>On the stage</Badge>
    </Specimen>
    <Specimen label="ProgressBar: part way, and low near a challenge's end" component="ProgressBar">
      <div style:width="100%" style:padding="0 22px">
        <ProgressBar value={0.4} />
        <br />
        <ProgressBar value={0.9} low />
      </div>
    </Specimen>
    <Specimen label="Countdown: the number, what it counts to, and the bar draining" component="Countdown">
      <Countdown countdown={{ count: 3, left: 0.6 }} label="Moving on"><span>Moving on</span></Countdown>
    </Specimen>
    <Specimen label="Legend: what a view's marks mean, opened from its button" component="Legend">
      <span>Marks</span>
      <Legend id="galleryLegend" groups={[TIMING]}>Clean: every note within 60 ms.</Legend>
    </Specimen>
    <Specimen label="Legend as an explainer: an i button and words" component="Legend">
      <span>Tempo ladder</span>
      <Legend id="galleryInfo" info="About the tempo ladder">Two clean runs in a row move you up a rung.</Legend>
    </Specimen>
    <Specimen label="TrendChart: a figure over recent runs, a column a run; hover or focus one for its tip" component="TrendChart" wide>
      <div style:width="100%">
        <TrendChart id="galleryTrend" caption="Average change time per run" axis={['3 s', '1.5 s', '0 s']} columns={TREND} />
      </div>
    </Specimen>
    <Specimen label="RunsCard: a History card's frame, its legend, Export and Clear at the head's right, then the totals, trend and runs given it" component="RunsCard" wide>
      <div style:width="100%">
        <RunsCard
          ids={{ heading: 'galleryRunsHeading', actions: 'galleryRunsActions', export: 'galleryRunsExport', clear: 'galleryRunsClear', empty: 'galleryRunsEmpty', body: 'galleryRunsBody' }}
          runs
          onexport={() => {}}
          onclear={() => {}}
        >
          {#snippet legend()}<Legend id="galleryRunsLegend" groups={[TIMING]} />{/snippet}
          <div class="score-stats">
            <Stat id="galleryRunsCount" value={6} label="Runs" />
            <Stat id="galleryRunsTime" value="14m" label="Time practised" />
          </div>
          <TrendChart id="galleryRunsTrend" caption="Average change time per run" axis={['3 s', '1.5 s', '0 s']} columns={TREND} />
        </RunsCard>
      </div>
    </Specimen>
  </div>
</section>
