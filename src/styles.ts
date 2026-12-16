/**
 * Every stylesheet, in the order they cascade: the fonts, then each feature's. The app (main.ts) and
 * the component gallery (ui/gallery/main.ts) both load this, so a component is drawn the same in
 * each, and the built site keeps the order: shared by both pages, it's one stylesheet, not the
 * library's ahead of the views'. A rule moved to another file keeps its place after the rules it
 * overrides: a component's stylesheet in ui/ comes just before the file it was taken from.
 */
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import './ui/base.css';
import './ui/type.css';
import './app/topbar.css';
import './ui/cards.css';
import './ui/side-panel.css';
import './trainer/trainer.css';
import './ui/progress.css';
import './trainer/stage/stage.css';
import './trainer/stage/ready-panel.css';
import './trainer/stage/results-panel.css';
import './trainer/stage/carousel.css';
import './trainer/stage/stage-bottom.css';
import './trainer/stage/stage-sizes.css';
import './common/chords/chord-diagram.css';
import './ui/buttons.css';
import './app/topbar-buttons.css';
import './ui/segmented.css';
import './ui/switch.css';
import './ui/range.css';
import './ui/dropdown.css';
import './ui/controls.css';
import './ui/stepper.css';
import './ui/countdown.css';
import './ui/confetti.css';
import './ui/key.css';
import './ui/chip.css';
import './ui/link.css';
import './trainer/setup/chord-pool.css';
import './ui/badge.css';
import './settings/microphone/microphone.css';
import './ui/stat.css';
import './trainer/score/score.css';
import './trainer/history/history.css';
import './tone/tone.css';
import './rhythm/rhythm.css';
import './rhythm/rhythm-results.css';
import './rhythm/rhythm-build.css';
import './rhythm/rhythm-sizes.css';
import './tuner/tuner.css';
import './learn/learn.css';
import './learn/path/path.css';
import './learn/lessons/lessons.css';
import './learn/lessons/basics/basics.css';
import './learn/lessons/two-strings/two-strings.css';
import './learn/lessons/two-shapes/two-shapes.css';
import './learn/lessons/find-it/find-it.css';
import './learn/scale/scale.css';
import './today/today.css';
import './today/run-notes.css';
import './today/today-sizes.css';
import './drills/drills.css';
import './drills/tab-strip.css';
import './drills/walk-map.css';
import './drills/stage-legend.css';
import './drills/stage-foot.css';
import './drills/run-tab.css';
import './drills/stage-sizes.css';
import './drills/ladder.css';
import './drills/panels.css';
import './drills/pattern-panel.css';
import './drills/history/history.css';
import './drills/touch.css';
import './settings/settings.css';
import './intro/intro.css';
