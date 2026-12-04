import {colors, widths} from './drawing-tools.js';

const icon = name => `<img src="./assets/${name}.svg" alt="" width="24" height="24">`;

export function createDrawingToolbar(host, drawing) {
  host.innerHTML = `
    <div class="drawing-tools" role="group" aria-label="Herramientas de dibujo">
      <span class="pencil-tool" role="img" aria-label="Lapicero">${icon('pencil')}</span>
      <button type="button" class="clear-board" aria-label="Borrar todo el dibujo" title="Borrar todo el dibujo">${icon('eraser')}</button>
    </div>
    <details class="ink-settings">
      <summary>${icon('palette')} <span>Color y grosor</span><i class="current-ink" aria-hidden="true"></i></summary>
    </details>
    <div class="ink-options" aria-label="Color y grosor del trazo">
      <div class="ink-colors" role="group" aria-label="Color del lapicero">
        ${colors.map(([value, name], index) => `<label class="ink-color" title="${name}">
          <input type="radio" name="ink-color" value="${index}" aria-label="${name}" ${index === 0 ? 'checked' : ''}>
          <span style="--swatch:${value}"></span></label>`).join('')}
      </div>
      <div class="ink-width" role="group" aria-label="Grosor del trazo">
        ${widths.map((width, index) => `<button type="button" data-width="${width}" aria-pressed="${index === 1}" aria-label="${['Trazo fino', 'Trazo medio', 'Trazo grueso'][index]}"><span style="--width-dot:${width + 2}px"></span></button>`).join('')}
      </div>
    </div>`;
  const settings = host.querySelector('details');
  const indicator = host.querySelector('.current-ink');
  function showColor() {
    indicator.style.setProperty('--swatch', colors[drawing.tool.color][0]);
  }
  host.addEventListener('change', event => {
    const control = event.target;
    if (control.name === 'ink-color') {
      drawing.tool.color = Number(control.value);
      showColor();
    }
  });
  const widthButtons = [...host.querySelectorAll('[data-width]')];
  function chooseWidth(width) {
    drawing.tool.width = width;
    for (const button of widthButtons) button.setAttribute('aria-pressed', Number(button.dataset.width) === width);
  }
  for (const button of widthButtons) button.onclick = () => chooseWidth(Number(button.dataset.width));
  host.querySelector('.clear-board').onclick = () => drawing.clear();
  host.addEventListener('keydown', event => {
    if (event.key === 'Escape' && settings.open) {
      event.stopPropagation();
      settings.open = false;
      settings.querySelector('summary').focus();
    }
  });
  return {
    close() { settings.open = false; },
    reset() {
      settings.open = false;
      host.querySelector('input[name=ink-color]').checked = true;
      drawing.tool.color = 0;
      chooseWidth(widths[1]);
      showColor();
    },
  };
}
