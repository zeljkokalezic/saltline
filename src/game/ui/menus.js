// settings storage, saved settings, controls markup and createMenuScreens
import { playerMetrics, qualityPresets } from '../core/game-core.js';

var settingsStorageKey = 'saltline.settings.v1',
  defaultSettings = { quality: 'auto', sens: 1, invertY: false, volume: 0.8, fov: playerMetrics.fov },
  qualityPresetNames = ['low', 'medium', 'high', 'ultra'];
function loadSavedSettings() {
  let settings = { ...defaultSettings };
  try {
    let savedSettings = JSON.parse(localStorage.getItem(settingsStorageKey) || 'null');
    if (savedSettings && typeof savedSettings == 'object') {
      if (savedSettings.quality === 'auto' || qualityPresetNames.includes(savedSettings.quality)) {
        settings.quality = savedSettings.quality;
      }
      if (Number.isFinite(savedSettings.sens)) {
        settings.sens = Math.min(3, Math.max(0.2, savedSettings.sens));
      }
      settings.invertY = !!savedSettings.invertY;
      if (Number.isFinite(savedSettings.volume)) {
        settings.volume = Math.min(1, Math.max(0, savedSettings.volume));
      }
      if (Number.isFinite(savedSettings.fov)) {
        settings.fov = Math.min(95, Math.max(60, savedSettings.fov));
      }
    }
  } catch {}
  return settings;
}
function saveSettings(settings) {
  try {
    localStorage.setItem(settingsStorageKey, JSON.stringify(settings));
  } catch {}
}
// No effect today: the keyboard list below carries a Melee (F) row, but nothing reads the melee
// action this build binds (see input.js); the row is documentation of a key that does nothing
// (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
var keyboardControlsListMarkup = `
  <dl class="keys">
    <div><dt>Move</dt><dd><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dd></div>
    <div><dt>Look</dt><dd>Mouse</dd></div>
    <div><dt>Fire</dt><dd>Left button</dd></div>
    <div><dt>Aim</dt><dd>Right button</dd></div>
    <div><dt>Reload</dt><dd><kbd>R</kbd></dd></div>
    <div><dt>Switch weapon</dt><dd><kbd>1</kbd> / <kbd>2</kbd>, <kbd>Q</kbd> or mouse wheel</dd></div>
    <div><dt>Cut relay</dt><dd>Hold <kbd>E</kbd></dd></div>
    <div><dt>Jump</dt><dd><kbd>Space</kbd></dd></div>
    <div><dt>Sprint</dt><dd><kbd>Shift</kbd></dd></div>
    <div><dt>Crouch</dt><dd><kbd>C</kbd> or <kbd>Ctrl</kbd></dd></div>
    <div><dt>Melee</dt><dd><kbd>F</kbd></dd></div>
    <div><dt>Pause</dt><dd><kbd>Esc</kbd> or <kbd>P</kbd></dd></div>
  </dl>`,
  touchControlsListMarkup = `
  <dl class="keys">
    <div><dt>Move</dt><dd>Left thumb, anywhere</dd></div>
    <div><dt>Look</dt><dd>Drag the right side</dd></div>
    <div><dt>Fire</dt><dd>Hold FIRE, drag to track</dd></div>
    <div><dt>Aim</dt><dd>AIM toggles</dd></div>
    <div><dt>Reload</dt><dd>RLD</dd></div>
    <div><dt>Switch weapon</dt><dd>SWAP</dd></div>
    <div><dt>Jump</dt><dd>JUMP</dd></div>
    <div><dt>Cut relay</dt><dd>Hold USE at a relay</dd></div>
    <div><dt>Sprint</dt><dd>Push the stick fully forward</dd></div>
  </dl>`;
export function createMenuScreens(game, actions) {
  let uiRoot = document.getElementById('ui'),
    settings = loadSavedSettings(),
    menuRoot = document.createElement('div');
  menuRoot.className = 'menu';
  menuRoot.dataset.screen = 'none';
  menuRoot.innerHTML = `
    <div class="m-veil"></div>
    <div class="m-bars"><i></i><i></i></div>

    <section class="m-screen m-title" data-s="title" aria-label="Saltline">
      <div class="m-title-main">
        <div class="m-eyebrow"><span class="m-tag">B4</span><span>Port Authority Breach Unit</span><span class="m-dim">Saltline Terminal \xB7 05:42</span></div>
        <h1 class="m-word">SALTLINE</h1>
        <p class="m-premise">The port\u2019s security net has gone feral. Cut its three uplinks. Reach the boat.</p>
        <div class="m-actions">
          <button class="btn primary" data-act="deploy">Deploy</button>
          <button class="btn" data-act="settings">Settings</button>
          <button class="btn m-only-narrow" data-act="controls">Controls</button>
        </div>
        <p class="m-note">Every surface, machine and sound is generated in your browser. Nothing is downloaded.</p>
      </div>
      <aside class="m-legend" aria-label="Controls at a glance">
        <div><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</span><span><kbd>Mouse</kbd> Look</span><span><kbd>LMB</kbd> Fire</span><span><kbd>RMB</kbd> Aim</span><span><kbd>R</kbd> Reload</span></div>
        <div><span><kbd>E</kbd> Cut relay</span><span><kbd>Space</kbd> Jump</span><span><kbd>Shift</kbd> Sprint</span><span><kbd>C</kbd> Crouch</span><span><kbd>Esc</kbd> Pause</span></div>
        <div class="lg-touch"><em>Touch</em><span>Left thumb moves</span><span>Right thumb looks</span><span>Fire \xB7 Aim \xB7 Reload \xB7 Jump on screen</span></div>
      </aside>
    </section>

    <section class="m-screen m-card" data-s="paused" aria-label="Paused">
      <div class="m-k">Operation on hold</div>
      <h2 class="m-h">Paused</h2>
      <p class="m-line" data-f="lookmode"></p>
      <div class="m-actions col">
        <button class="btn primary" data-act="resume">Resume</button>
        <button class="btn" data-act="settings">Settings</button>
        <button class="btn" data-act="controls">Controls</button>
        <button class="btn" data-act="restart">Restart mission</button>
      </div>
    </section>

    <section class="m-screen m-card m-dead" data-s="dead" aria-label="Signal lost">
      <div class="m-k">Breacher down</div>
      <h2 class="m-h">Signal lost</h2>
      <dl class="m-stats"><div><dt>Time survived</dt><dd data-f="dead-time">00:00</dd></div><div><dt>Relays cut</dt><dd data-f="dead-relays">0/3</dd></div></dl>
      <div class="m-actions col"><button class="btn primary" data-act="retry">Retry</button></div>
    </section>

    <section class="m-screen m-card m-debrief" data-s="complete" aria-label="Debrief">
      <div class="m-k">Berth 4 \xB7 Debrief</div>
      <h2 class="m-h">Saltline is dark</h2>
      <div class="m-rating"><span>Rating</span><b data-f="rating">Clean</b></div>
      <dl class="m-stats">
        <div><dt>Time</dt><dd data-f="time">00:00</dd></div>
        <div><dt>Accuracy</dt><dd data-f="acc">0%</dd></div>
        <div><dt>Machines destroyed</dt><dd data-f="kills">0</dd></div>
        <div><dt>Retries</dt><dd data-f="retries">0</dd></div>
      </dl>
      <div class="m-actions col"><button class="btn primary" data-act="redeploy">Redeploy</button></div>
    </section>

    <div class="panel" role="dialog" aria-modal="true" aria-label="Settings and controls" tabindex="-1" hidden>
      <header class="panel-h">
        <div class="tabs" role="tablist">
          <button class="tab" role="tab" data-tab="settings" aria-selected="true">Settings</button>
          <button class="tab" role="tab" data-tab="controls" aria-selected="false">Controls</button>
        </div>
        <button class="btn small" data-act="close-panel">Close</button>
      </header>
      <div class="panel-b" data-pane="settings">
        <div class="row"><label id="l-q">Graphics quality</label>
          <div class="seg" role="group" aria-labelledby="l-q">${qualityPresetNames.map((presetName) => `<button data-q="${presetName}" aria-pressed="false">${presetName}</button>`).join('')}</div></div>
        <div class="row"><label for="s-sens">Mouse sensitivity</label><div class="slider"><input id="s-sens" type="range" min="0.2" max="3" step="0.05"><output data-o="sens"></output></div></div>
        <div class="row"><label id="l-inv">Invert Y</label><button class="toggle" data-act="invert" aria-labelledby="l-inv" aria-pressed="false"><i></i><span>Off</span></button></div>
        <div class="row"><label for="s-vol">Master volume</label><div class="slider"><input id="s-vol" type="range" min="0" max="100" step="1"><output data-o="vol"></output></div></div>
        <div class="row"><label for="s-fov">Field of view</label><div class="slider"><input id="s-fov" type="range" min="60" max="95" step="1"><output data-o="fov"></output></div></div>
        <div class="row" data-row="fs"><label id="l-fs">Display</label><button class="btn small" data-act="fullscreen" aria-labelledby="l-fs fs-t"><span id="fs-t">Enter fullscreen</span></button></div>
        <p class="panel-note" data-f="qnote"></p>
      </div>
      <div class="panel-b" data-pane="controls" hidden>
        <h3>Keyboard \xB7 Mouse</h3>${keyboardControlsListMarkup}
        <p class="panel-note">If the browser will not capture the mouse, hold a mouse button and drag to look (left also fires, right also aims). Arrow keys or <kbd>I</kbd><kbd>J</kbd><kbd>K</kbd><kbd>L</kbd> turn, <kbd>Enter</kbd> fires.</p>
        <h3>Touch</h3>${touchControlsListMarkup}
        <h3>Gamepad</h3>
        <p class="panel-note">Sticks move and look \xB7 RT fire \xB7 LT aim \xB7 A jump \xB7 B crouch \xB7 X reload \xB7 LB switch weapon \xB7 Y cut relay \xB7 L3 sprint \xB7 Start pause.</p>
      </div>
    </div>

    <div class="loc-card" aria-hidden="true"><i></i><b>Saltline Terminal \xB7 Berth 4 \xB7 05:42</b><span>Port Authority Breach Unit \u2014 one breacher, no backup</span></div>
  `;
  uiRoot.appendChild(menuRoot);
  let findOne = (selector) => menuRoot.querySelector(selector),
    findAll = (selector) => [...menuRoot.querySelectorAll(selector)],
    panel = findOne('.panel'),
    locationCard = findOne('.loc-card'),
    field = (fieldName) => menuRoot.querySelector(`[data-f="${fieldName}"]`),
    sensitivitySlider = findOne('#s-sens'),
    volumeSlider = findOne('#s-vol'),
    fovSlider = findOne('#s-fov'),
    currentScreen = 'none',
    focusBeforePanel = null;
  function applySettings(settingName) {
    if (
      ((!settingName || settingName === 'sens') && (game.input.sensitivity = settings.sens),
      (!settingName || settingName === 'invertY') && (game.input.invertY = settings.invertY),
      !settingName || settingName === 'volume')
    )
      try {
        if (game.audio && game.audio.setVolume) {
          game.audio.setVolume(settings.volume);
        }
      } catch (error) {
        console.error(error);
      }
    if (
      ((!settingName || settingName === 'fov') && game.player && game.player.setFov && game.player.setFov(settings.fov),
      settingName === 'quality' ||
        (!settingName &&
          settings.quality !== 'auto' &&
          !game.params.shot &&
          !game.params.q &&
          settings.quality !== (game.quality && game.quality.name)))
    ) {
      let qualityPreset = qualityPresets[settings.quality];
      if (qualityPreset)
        try {
          if (game.render && game.render.setQuality) {
            game.render.setQuality({ ...qualityPreset });
          } else {
            game.quality = { ...qualityPreset };
          }
        } catch (error) {
          console.error('[game] setQuality failed', error);
        }
    }
  }
  function syncControls() {
    let activeQuality = settings.quality === 'auto' ? game.quality && game.quality.name : settings.quality;
    for (let button of findAll('.seg button'))
      button.setAttribute('aria-pressed', String(button.dataset.q === activeQuality));
    sensitivitySlider.value = settings.sens;
    volumeSlider.value = Math.round(settings.volume * 100);
    fovSlider.value = settings.fov;
    findOne('[data-o="sens"]').textContent = settings.sens.toFixed(2) + '\xD7';
    findOne('[data-o="vol"]').textContent = Math.round(settings.volume * 100) + '%';
    findOne('[data-o="fov"]').textContent = Math.round(settings.fov) + '\xB0';
    let invertToggle = findOne('[data-act="invert"]');
    invertToggle.setAttribute('aria-pressed', String(settings.invertY));
    invertToggle.querySelector('span').textContent = settings.invertY ? 'On' : 'Off';
    field('qnote').textContent =
      settings.quality === 'auto'
        ? `Quality was picked for this device (${activeQuality || 'default'}). Lower it if the frame rate struggles.`
        : 'Quality changes apply at once; shadows and reflections may take a moment to rebuild.';
  }
  sensitivitySlider.addEventListener('input', () => {
    settings.sens = +sensitivitySlider.value;
    applySettings('sens');
    syncControls();
    saveSettings(settings);
  });
  volumeSlider.addEventListener('input', () => {
    settings.volume = +volumeSlider.value / 100;
    applySettings('volume');
    syncControls();
    saveSettings(settings);
  });
  fovSlider.addEventListener('input', () => {
    settings.fov = +fovSlider.value;
    applySettings('fov');
    syncControls();
    saveSettings(settings);
  });
  let fullscreenRow = findOne('[data-row="fs"]'),
    fullscreenLabel = findOne('#fs-t'),
    currentFullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement || null,
    fullscreenTarget = document.getElementById('app') || document.documentElement;
  (fullscreenTarget &&
    (fullscreenTarget.requestFullscreen || fullscreenTarget.webkitRequestFullscreen) &&
    document.fullscreenEnabled !== false &&
    document.webkitFullscreenEnabled !== false) ||
    (fullscreenRow.hidden = true);
  function onFullscreenError() {
    fullscreenLabel.textContent = 'Fullscreen is not available here';
  }
  function toggleFullscreen() {
    try {
      if (currentFullscreenElement()) {
        (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        return;
      }
      let requestPromise = (fullscreenTarget.requestFullscreen || fullscreenTarget.webkitRequestFullscreen).call(
        fullscreenTarget,
      );
      if (requestPromise && requestPromise.catch) {
        requestPromise.catch(onFullscreenError);
      }
    } catch {
      onFullscreenError();
    }
  }
  let syncFullscreenLabel = () => {
    fullscreenLabel.textContent = currentFullscreenElement() ? 'Exit fullscreen' : 'Enter fullscreen';
  };
  document.addEventListener('fullscreenchange', syncFullscreenLabel);
  document.addEventListener('webkitfullscreenchange', syncFullscreenLabel);
  function openPanel(paneName) {
    focusBeforePanel = document.activeElement;
    panel.hidden = false;
    menuRoot.classList.add('panel-open');
    showTab(paneName || 'settings');
    try {
      panel.focus({ preventScroll: true });
    } catch {}
  }
  function closePanel() {
    return panel.hidden
      ? false
      : ((panel.hidden = true),
        menuRoot.classList.remove('panel-open'),
        focusBeforePanel && focusBeforePanel.focus && menuRoot.contains(focusBeforePanel)
          ? focusBeforePanel.focus()
          : focusPrimaryButton(),
        true);
  }
  function showTab(paneName) {
    for (let tab of findAll('.tab')) tab.setAttribute('aria-selected', String(tab.dataset.tab === paneName));
    for (let pane of findAll('.panel-b')) pane.hidden = pane.dataset.pane !== paneName;
  }
  function focusPrimaryButton() {
    let primaryButton = menuRoot.querySelector(`.m-screen[data-s="${currentScreen}"] .btn.primary`);
    if (primaryButton)
      try {
        primaryButton.focus({ preventScroll: true });
      } catch {}
  }
  menuRoot.addEventListener('click', (event) => {
    let button = event.target.closest('button');
    if (!button || !menuRoot.contains(button)) return;
    if ((game.events.emit('ui:click', {}), button.dataset.q)) {
      settings.quality = button.dataset.q;
      applySettings('quality');
      syncControls();
      saveSettings(settings);
      return;
    }
    if (button.dataset.tab) {
      showTab(button.dataset.tab);
      return;
    }
    let action = button.dataset.act;
    if (action === 'settings') {
      openPanel('settings');
    } else if (action === 'controls') {
      openPanel('controls');
    } else if (action === 'close-panel') {
      closePanel();
    } else if (action === 'invert') {
      settings.invertY = !settings.invertY;
      applySettings('invertY');
      syncControls();
      saveSettings(settings);
    } else if (action === 'fullscreen') {
      toggleFullscreen();
    } else if (action && actions[action]) {
      actions[action](event);
    }
  });
  menuRoot.addEventListener('mouseover', (event) => {
    let button = event.target.closest('button');
    if (button && event.relatedTarget && !button.contains(event.relatedTarget)) {
      game.events.emit('ui:hover', {});
    }
  });
  menuRoot.addEventListener('keydown', (event) => {
    if (
      (event.code === 'Escape' && !panel.hidden && (closePanel(), event.stopPropagation(), event.preventDefault()),
      event.code === 'Tab' && !panel.hidden)
    ) {
      let focusableControls = [...panel.querySelectorAll('button, input')].filter(
        (control) => control.offsetParent !== null,
      );
      if (!focusableControls.length) return;
      let firstControl = focusableControls[0],
        lastControl = focusableControls[focusableControls.length - 1];
      if (event.shiftKey && document.activeElement === firstControl) {
        lastControl.focus();
        event.preventDefault();
      } else if (!event.shiftKey && document.activeElement === lastControl) {
        firstControl.focus();
        event.preventDefault();
      }
    }
  });
  let formatTime = (totalSeconds) => (
      (totalSeconds = Math.max(0, Math.floor(totalSeconds))),
      String(Math.floor(totalSeconds / 60)).padStart(2, '0') + ':' + String(totalSeconds % 60).padStart(2, '0')
    ),
    menus = {
      root: menuRoot,
      settings: settings,
      fmtTime: formatTime,
      get screen() {
        return currentScreen;
      },
      get panelOpen() {
        return !panel.hidden;
      },
      closePanel: closePanel,
      show(screenName) {
        if (screenName !== currentScreen) {
          currentScreen = screenName;
          menuRoot.dataset.screen = screenName;
          closePanel();
          menuRoot.classList.toggle('open', screenName !== 'none');
          if (screenName !== 'none') {
            syncControls();
            setTimeout(focusPrimaryButton, 30);
          } else if (document.activeElement && menuRoot.contains(document.activeElement)) {
            document.activeElement.blur();
          }
        }
      },
      locationCard(shown) {
        locationCard.classList.toggle('on', !!shown);
      },
      setLookMode(text) {
        field('lookmode').textContent = text || '';
      },
      setDead({ time: seconds, relays: cutCount, total: totalCount }) {
        field('dead-time').textContent = formatTime(seconds);
        field('dead-relays').textContent = `${cutCount}/${totalCount}`;
      },
      setDebrief({ time: seconds, accuracy, kills, retries, rating }) {
        field('time').textContent = formatTime(seconds);
        field('acc').textContent = accuracy == null ? '\u2014' : Math.round(accuracy * 100) + '%';
        field('kills').textContent = String(kills);
        field('retries').textContent = String(retries);
        field('rating').textContent = rating;
      },
      applySettings: applySettings,
    };
  return (syncControls(), menus);
}
