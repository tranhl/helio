/** The History cards' Export: everything this browser keeps (see exportData), downloaded as one JSON file. */
import { exportData } from '../trainer/history/history.ts';
import { history } from '../trainer/history/history.svelte.ts';
import { rhythmHistory } from '../rhythm/history/history.svelte.ts';
import { drillHistory } from '../drills/history/history.svelte.ts';
import { settings } from '../settings/settings.svelte.ts';

export function downloadEverything() {
  const data = exportData($state.snapshot(settings), history.runs, history.cards, rhythmHistory.runs, drillHistory.runs);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `helio-history-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
