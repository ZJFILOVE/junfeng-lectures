import { renderBoardExportMode } from './board-mode.js?v=8e2a835a';

const params = new URLSearchParams(location.search);
const resolvedUrl = params.get('resolved');
const rootEl = document.getElementById('board-export-root');
if (!resolvedUrl) {
  rootEl.innerHTML = '<pre>Missing ?resolved= URL</pre>';
} else {
  const resp = await fetch(resolvedUrl);
  const data = await resp.json();
  await renderBoardExportMode(rootEl, data, params);
}
