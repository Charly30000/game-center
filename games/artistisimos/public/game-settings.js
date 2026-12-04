export function createGameSettings(host, {action}) {
  host.innerHTML = `<div class="round-setting" role="group" aria-label="Rondas">
    <strong>Rondas</strong><div class="round-stepper">
    <button type="button" data-step="-1" aria-label="Una ronda menos"><span class="ui-icon" data-icon="back" aria-hidden="true"></span></button>
    <output aria-live="polite"></output>
    <button type="button" data-step="1" aria-label="Una ronda más"><span class="ui-icon" data-icon="forward" aria-hidden="true"></span></button>
    </div></div><p class="round-description">Cada jugador dibuja una vez por ronda. Hay 100 segundos para acertar.</p>`;
  const rounds = host.querySelector('output');
  const [less, more] = host.querySelectorAll('[data-step]');
  let value = 3;
  let busy = false;
  function render() {
    rounds.value = value;
    less.disabled = busy || value <= 1;
    more.disabled = busy || value >= 5;
  }
  for (const button of [less, more]) {
    button.onclick = async () => {
      busy = true;
      render();
      try { await action('settings', {rounds: value + Number(button.dataset.step)}); }
      finally {
        busy = false;
        render();
      }
    };
  }
  return {
    update(state) { value = state.settings.rounds; render(); },
    dispose() { host.replaceChildren(); },
  };
}
