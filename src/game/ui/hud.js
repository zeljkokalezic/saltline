// compass tape and prompt ring, createHudElement and createHud
import * as THREE from 'three';

var compassPixelsPerDegree = 4,
  compassTapeStartDegrees = -90,
  compassTapeEndDegrees = 450,
  compassPointLabels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' },
  interactRingCircumference = 2 * Math.PI * 19;
function createHudElement(tagName, className, contentHtml) {
  let element = document.createElement(tagName);
  return (
    className && (element.className = className), contentHtml != null && (element.innerHTML = contentHtml), element
  );
}
export function createHud(game) {
  let uiRoot = document.getElementById('ui'),
    hudRoot = createHudElement('div', 'hud');
  hudRoot.setAttribute('aria-hidden', 'true');
  let compass = createHudElement('div', 'h-compass'),
    tape = createHudElement('div', 'h-tape'),
    tapeMarkup = '';
  for (let k = compassTapeStartDegrees; k <= compassTapeEndDegrees; k += 5) {
    let tickX = (k - compassTapeStartDegrees) * compassPixelsPerDegree,
      bearing = ((k % 360) + 360) % 360,
      isPoint = bearing % 45 === 0,
      isNumberTick = bearing % 15 === 0;
    tapeMarkup += `<i class="${isPoint ? 'mj' : isNumberTick ? 'md' : 'mn'}" style="left:${tickX}px"></i>`;
    if (isPoint) {
      tapeMarkup += `<b class="${bearing % 90 === 0 ? 'card' : 'ic'}" style="left:${tickX}px">${compassPointLabels[bearing]}</b>`;
    } else if (bearing % 15 === 0) {
      tapeMarkup += `<b class="num" style="left:${tickX}px">${String(bearing).padStart(3, '0')}</b>`;
    }
  }
  tape.innerHTML = tapeMarkup;
  let tapeWrap = createHudElement('div', 'h-tape-wrap');
  tapeWrap.appendChild(tape);
  let compassMarks = createHudElement('div', 'h-cmarks'),
    headingReadout = createHudElement('div', 'h-heading', '000');
  compass.append(tapeWrap, createHudElement('i', 'h-needle'), compassMarks, headingReadout);
  let objectivePanel = createHudElement(
      'div',
      'h-obj',
      '<div class="h-k">Objective</div><div class="h-obj-t"></div><div class="h-relays"><span>Relays</span><i></i><i></i><i></i><b>0/3</b></div>',
    ),
    objectiveText = objectivePanel.querySelector('.h-obj-t'),
    relayRow = objectivePanel.querySelector('.h-relays'),
    relayCount = relayRow.querySelector('b'),
    relayPips = [...relayRow.querySelectorAll('i')],
    warningBanner = createHudElement('div', 'h-warn'),
    crosshair = createHudElement(
      'div',
      'h-cross',
      '<i class="c-t"></i><i class="c-b"></i><i class="c-l"></i><i class="c-r"></i><i class="c-dot"></i>',
    ),
    crosshairTicks = crosshair.querySelectorAll('i'),
    hitmarker = createHudElement('div', 'h-hit', '<i></i><i></i><i></i><i></i>'),
    damageArcLayer = createHudElement('div', 'h-arcs'),
    damageArcs = [];
  for (let k = 0; k < 4; k++) {
    let arcElement = createHudElement(
      'div',
      'h-arc',
      '<svg viewBox="-100 -100 200 200"><path d="M -38 -84 A 92 92 0 0 1 38 -84" /><path class="tip" d="M -7 -97 L 0 -106 L 7 -97" /></svg>',
    );
    damageArcLayer.appendChild(arcElement);
    damageArcs.push({ el: arcElement, life: 0, src: new THREE.Vector3(), op: -1, rot: 1e9 });
  }
  let interactPrompt = createHudElement(
      'div',
      'h-prompt',
      `<svg viewBox="-24 -24 48 48"><circle class="bg" r="19"/><circle class="fg" r="19" stroke-dasharray="${interactRingCircumference.toFixed(2)}" stroke-dashoffset="${interactRingCircumference.toFixed(2)}" transform="rotate(-90)"/></svg><span class="h-key">E</span><span class="h-plabel"></span>`,
    ),
    promptRingProgress = interactPrompt.querySelector('.fg'),
    promptKey = interactPrompt.querySelector('.h-key'),
    promptLabel = interactPrompt.querySelector('.h-plabel'),
    killFeed = createHudElement('div', 'h-feed'),
    messageBanner = createHudElement('div', 'h-msg'),
    healthPanel = createHudElement(
      'div',
      'h-health',
      '<div class="h-k">Vitals</div><div class="h-hp-row"><b class="h-hp-n">100</b><div class="h-hp-bar">' +
        '<i></i>'.repeat(10) +
        '</div></div>',
    ),
    healthNumber = healthPanel.querySelector('.h-hp-n'),
    healthSegments = [...healthPanel.querySelectorAll('.h-hp-bar i')],
    ammoPanel = createHudElement(
      'div',
      'h-ammo',
      '<div class="h-cue"></div><div class="h-ammo-row"><b class="h-ammo-n">30</b><span class="h-ammo-r">120</span></div><div class="h-pips"></div><div class="h-wname"></div>',
    ),
    ammoCount = ammoPanel.querySelector('.h-ammo-n'),
    reserveCount = ammoPanel.querySelector('.h-ammo-r'),
    magPips = ammoPanel.querySelector('.h-pips'),
    weaponNameLabel = ammoPanel.querySelector('.h-wname'),
    ammoCue = ammoPanel.querySelector('.h-cue'),
    worldMarkers = createHudElement('div', 'h-marks');
  hudRoot.append(
    worldMarkers,
    compass,
    objectivePanel,
    warningBanner,
    damageArcLayer,
    crosshair,
    hitmarker,
    interactPrompt,
    killFeed,
    messageBanner,
    healthPanel,
    ammoPanel,
  );
  uiRoot.appendChild(hudRoot);
  let commsBox = createHudElement(
    'div',
    'comms',
    '<span class="comms-who">Control</span><span class="comms-t"></span>',
  );
  commsBox.setAttribute('role', 'status');
  commsBox.setAttribute('aria-live', 'polite');
  let commsText = commsBox.querySelector('.comms-t');
  uiRoot.appendChild(commsBox);
  let hudVisible = false,
    tapeWidthPx = 420,
    viewportWidth = innerWidth,
    viewportHeight = innerHeight,
    painted = {
      ammo: -1,
      mag: -1,
      reserve: -1,
      name: null,
      cue: null,
      low: null,
      hp: -1,
      hpSeg: -1,
      hurt: null,
      head: -1,
      tapeX: 1e9,
      gap: -1,
      crossOn: null,
      promptOn: null,
      promptText: null,
      promptT: -1,
      promptKey: null,
      marksOn: null,
      done: -1,
      total: -1,
    },
    magPipElements = [],
    currentObjective = '',
    typedChars = 0,
    typeAccumulator = 0,
    radioQueue = [],
    activeRadioLine = null,
    typedRadioChars = 0,
    radioTypeAccumulator = 0,
    radioHoldSeconds = 0,
    warningSeconds = 0,
    messageSeconds = 0,
    feedEntries = [],
    markerStates = [],
    projectionScratch = new THREE.Vector3(),
    lastFeedEntry = null,
    lastKillFrame = -1;
  function relayout() {
    viewportWidth = innerWidth;
    viewportHeight = innerHeight;
    tapeWidthPx = compass.clientWidth || Math.min(420, viewportWidth * 0.6);
    painted.tapeX = 1e9;
    painted.gap = -1;
    for (let marker of markerStates) {
      marker.lastC = 1e9;
      marker.lastW = '';
    }
  }
  addEventListener('resize', relayout);
  game.events.on('player:hitEnemy', (hitEvent) => {
    hud.hitmarker(
      hitEvent && hitEvent.killed ? 'kill' : hitEvent && (hitEvent.weak || hitEvent.part === 'weak') ? 'weak' : 'hit',
    );
    if (
      hitEvent &&
      hitEvent.killed &&
      hitEvent.weak &&
      lastFeedEntry &&
      lastKillFrame === game.time.frame &&
      !lastFeedEntry.weak
    ) {
      lastFeedEntry.weak = true;
      lastFeedEntry.el.innerHTML += '<em>Weak point</em>';
    }
  });
  game.events.on('enemy:killed', (killEvent) => {
    let enemyLabel = String(
      (killEvent && (killEvent.type || (killEvent.enemy && killEvent.enemy.type))) || 'machine',
    ).toUpperCase();
    lastFeedEntry = hud.feed(`<b>${enemyLabel}</b> destroyed`);
    lastKillFrame = game.time.frame;
  });
  game.events.on('player:hit', (hitTakenEvent) => {
    if (!hitTakenEvent || !hitTakenEvent.fromPos) return;
    let targetArc = damageArcs[0];
    for (let arc of damageArcs) {
      if (arc.life <= 0) {
        targetArc = arc;
        break;
      }
      if (arc.life < targetArc.life) {
        targetArc = arc;
      }
    }
    targetArc.src.copy(hitTakenEvent.fromPos);
    targetArc.life = 1.5;
    targetArc.max = 1.5;
  });
  let hud = {
    root: hudRoot,
    show(visible) {
      visible = !!visible;
      if (visible !== hudVisible) {
        hudVisible = visible;
        hudRoot.classList.toggle('on', visible);
        if (visible) {
          relayout();
        }
      }
    },
    setObjective(text) {
      text = text || '';
      if (text !== currentObjective) {
        currentObjective = text;
        typedChars = 0;
        typeAccumulator = 0;
        objectiveText.textContent = '';
        objectivePanel.classList.toggle('has', !!text);
        objectivePanel.classList.remove('flash');
        objectivePanel.offsetWidth;
        objectivePanel.classList.add('flash');
      }
    },
    setRelays(cutCount, totalCount) {
      if (!(cutCount === painted.done && totalCount === painted.total)) {
        if (totalCount !== painted.total) {
          relayPips.forEach((pip) => pip.remove());
          relayPips = [];
          for (let index = 0; index < totalCount; index++) {
            let pipElement = document.createElement('i');
            relayRow.insertBefore(pipElement, relayCount);
            relayPips.push(pipElement);
          }
        }
        painted.done = cutCount;
        painted.total = totalCount;
        relayPips.forEach((pip, index) => pip.classList.toggle('cut', index < cutCount));
        relayCount.textContent = `${cutCount}/${totalCount}`;
        relayRow.classList.toggle('all', cutCount >= totalCount && totalCount > 0);
      }
    },
    setMarkers(markers) {
      for (let marker of markerStates) {
        marker.cEl.remove();
        marker.wEl.remove();
      }
      markerStates = (markers || []).map((markerSpec) => {
        let compassMarker = createHudElement(
            'div',
            'h-cm ' + (markerSpec.kind || 'relay'),
            `<i></i><b>${markerSpec.short || ''}</b><span></span>`,
          ),
          worldMarker = createHudElement(
            'div',
            'h-wm ' + (markerSpec.kind || 'relay'),
            `<i></i><b>${markerSpec.short || ''}</b><span></span>`,
          );
        return (
          compassMarks.appendChild(compassMarker),
          worldMarkers.appendChild(worldMarker),
          {
            ...markerSpec,
            cEl: compassMarker,
            wEl: worldMarker,
            cDist: compassMarker.querySelector('span'),
            wDist: worldMarker.querySelector('span'),
            lastD: -1,
            lastC: 1e9,
            lastW: '',
            vis: null,
          }
        );
      });
    },
    setPrompt(label, progress = 0) {
      let promptVisible = !!label;
      if (
        (promptVisible !== painted.promptOn &&
          ((painted.promptOn = promptVisible),
          interactPrompt.classList.toggle('on', promptVisible),
          game.input.setPrompt && game.input.setPrompt(promptVisible)),
        !promptVisible)
      )
        return;
      let keyLabel = game.input.touch ? 'USE' : game.input.gamepad && !game.input.locked ? 'Y' : 'E';
      if (keyLabel !== painted.promptKey) {
        painted.promptKey = keyLabel;
        promptKey.textContent = keyLabel;
        promptKey.classList.toggle('wide', keyLabel.length > 1);
      }
      let promptText = `Hold ${keyLabel} \u2014 ${label}`;
      if (promptText !== painted.promptText) {
        painted.promptText = promptText;
        promptLabel.textContent = promptText;
      }
      let quantizedProgress = Math.round(progress * 200) / 200;
      if (quantizedProgress !== painted.promptT) {
        painted.promptT = quantizedProgress;
        promptRingProgress.setAttribute(
          'stroke-dashoffset',
          (interactRingCircumference * (1 - quantizedProgress)).toFixed(2),
        );
        interactPrompt.classList.toggle('busy', quantizedProgress > 0);
      }
    },
    radio(text, seconds = 4.5) {
      if (text) {
        radioQueue.push({ text, secs: seconds });
      }
    },
    clearRadio() {
      radioQueue.length = 0;
      activeRadioLine = null;
      commsBox.classList.remove('on');
    },
    warn(text, seconds = 3) {
      warningBanner.textContent = text;
      warningSeconds = seconds;
      warningBanner.classList.remove('on');
      warningBanner.offsetWidth;
      warningBanner.classList.add('on');
    },
    message(text, seconds = 3) {
      messageBanner.textContent = text || '';
      messageSeconds = text ? seconds : 0;
      messageBanner.classList.toggle('on', !!text);
    },
    feed(html) {
      let feedElement = createHudElement('div', 'h-fl', html);
      killFeed.appendChild(feedElement);
      let feedEntry = { el: feedElement, life: 4.2, weak: false };
      for (feedEntries.push(feedEntry); feedEntries.length > 4; ) feedEntries.shift().el.remove();
      return feedEntry;
    },
    hitmarker(kind = 'hit') {
      hitmarker.className = 'h-hit ' + kind;
      let popScale = kind === 'weak' || kind === 'kill' ? 1.5 : 1.15;
      try {
        hitmarker.animate(
          [
            { opacity: 1, transform: `translate(-50%,-50%) scale(${popScale})` },
            { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.35 },
            { opacity: 0, transform: 'translate(-50%,-50%) scale(0.92)' },
          ],
          { duration: kind === 'kill' ? 420 : 240, easing: 'ease-out' },
        );
      } catch {}
    },
    reset() {
      radioQueue.length = 0;
      activeRadioLine = null;
      commsBox.classList.remove('on');
      for (let feedEntry of feedEntries) feedEntry.el.remove();
      feedEntries.length = 0;
      for (let damageArc of damageArcs) damageArc.life = 0;
      warningSeconds = 0;
      warningBanner.classList.remove('on');
      hud.message('');
      hud.setPrompt(null);
      hud.setObjective('');
      painted.hp = -1;
    },
    update: updateHud,
  };
  function updateHud(deltaTime) {
    if ((updateRadio(deltaTime), !hudVisible)) return;
    let player = game.player,
      weapon = game.weapon || {},
      camera = game.camera,
      adsAmount = player.ads || 0,
      headingDegrees = ((-player.yaw * 180) / Math.PI) % 360;
    if (headingDegrees < 0) {
      headingDegrees += 360;
    }
    let tapeOffsetX =
      Math.round((tapeWidthPx / 2 - (headingDegrees - compassTapeStartDegrees) * compassPixelsPerDegree) * 2) / 2;
    if (tapeOffsetX !== painted.tapeX) {
      painted.tapeX = tapeOffsetX;
      tape.style.transform = `translate3d(${tapeOffsetX}px,0,0)`;
    }
    let roundedHeading = Math.round(headingDegrees) % 360;
    if (roundedHeading !== painted.head) {
      painted.head = roundedHeading;
      headingReadout.textContent = String(roundedHeading).padStart(3, '0');
    }
    let markersShown = adsAmount < 0.5;
    if (
      (markersShown !== painted.marksOn &&
        ((painted.marksOn = markersShown), worldMarkers.classList.toggle('off', !markersShown)),
      markerStates.length)
    ) {
      camera.updateMatrixWorld();
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      let tapeHalfWidth = tapeWidthPx / 2 - 14;
      for (let marker of markerStates) {
        let deltaX = marker.pos.x - player.pos.x,
          deltaZ = marker.pos.z - player.pos.z,
          distanceMeters = Math.round(Math.hypot(deltaX, deltaZ));
        if (distanceMeters !== marker.lastD) {
          marker.lastD = distanceMeters;
          let distanceLabel = distanceMeters + 'm';
          marker.cDist.textContent = distanceLabel;
          marker.wDist.textContent = distanceLabel;
        }
        let bearingOffset = (Math.atan2(deltaX, -deltaZ) * 180) / Math.PI - headingDegrees;
        bearingOffset = ((bearingOffset + 540) % 360) - 180;
        let markerOffsetX = Math.round(
          Math.max(-tapeHalfWidth, Math.min(tapeHalfWidth, bearingOffset * compassPixelsPerDegree)),
        );
        if (markerOffsetX !== marker.lastC) {
          marker.lastC = markerOffsetX;
          marker.cEl.style.transform = `translate3d(${markerOffsetX}px,0,0)`;
          marker.cEl.classList.toggle('edge', Math.abs(markerOffsetX) >= tapeHalfWidth);
        }
        projectionScratch
          .set(marker.pos.x, marker.pos.y + (marker.kind === 'extract' ? 1.2 : 1.9), marker.pos.z)
          .project(camera);
        let screenX,
          screenY,
          isOffscreen = false;
        if (
          (projectionScratch.z > 1 &&
            ((isOffscreen = true),
            (projectionScratch.x = -projectionScratch.x),
            (projectionScratch.y = -projectionScratch.y)),
          isOffscreen || Math.abs(projectionScratch.x) > 0.9 || Math.abs(projectionScratch.y) > 0.82)
        ) {
          isOffscreen = true;
          let edgeScale = Math.max(Math.abs(projectionScratch.x) / 0.9, Math.abs(projectionScratch.y) / 0.82, 0.001);
          if (((projectionScratch.x /= edgeScale), (projectionScratch.y /= edgeScale), projectionScratch.z > 1)) {
            let behindEdgeScale = Math.max(Math.abs(projectionScratch.x) / 0.9, Math.abs(projectionScratch.y) / 0.82);
            if (behindEdgeScale < 0.999) {
              projectionScratch.x /= behindEdgeScale;
              projectionScratch.y /= behindEdgeScale;
            }
          }
        }
        screenX = Math.round((projectionScratch.x * 0.5 + 0.5) * viewportWidth);
        screenY = Math.round((-projectionScratch.y * 0.5 + 0.5) * viewportHeight);
        let isCentred = !isOffscreen && Math.hypot(projectionScratch.x, projectionScratch.y * 0.6) < 0.16,
          markerKey =
            screenX +
            ',' +
            screenY +
            (isOffscreen ? 'o' : '') +
            (distanceMeters < 3 ? 'n' : '') +
            (isCentred ? 'd' : '');
        if (markerKey !== marker.lastW) {
          marker.lastW = markerKey;
          marker.wEl.style.transform = `translate3d(${screenX}px,${screenY}px,0)`;
          marker.wEl.classList.toggle('offscreen', isOffscreen);
          marker.wEl.classList.toggle('near', distanceMeters < 3);
          marker.wEl.classList.toggle('dim', isCentred);
        }
      }
    }
    let crosshairShown = adsAmount <= 0.6 && player.alive && weapon.state !== 'reloading_hidden';
    if (
      (crosshairShown !== painted.crossOn &&
        ((painted.crossOn = crosshairShown), crosshair.classList.toggle('off', !crosshairShown)),
      crosshairShown)
    ) {
      let spreadRadians = typeof weapon.spread == 'number' ? weapon.spread : 0.012,
        halfFovRadians = (camera.fov * Math.PI) / 360,
        crosshairGap =
          (Math.tan(spreadRadians) / Math.tan(halfFovRadians)) * (viewportHeight / 2) + 4 + (player.sprinting ? 10 : 0);
      crosshairGap = Math.round(Math.max(4, Math.min(70, crosshairGap)) * 2) / 2;
      if (crosshairGap !== painted.gap) {
        painted.gap = crosshairGap;
        crosshairTicks[0].style.transform = `translate3d(-50%,${-crosshairGap}px,0) translateY(-100%)`;
        crosshairTicks[1].style.transform = `translate3d(-50%,${crosshairGap}px,0)`;
        crosshairTicks[2].style.transform = `translate3d(${-crosshairGap}px,-50%,0) translateX(-100%)`;
        crosshairTicks[3].style.transform = `translate3d(${crosshairGap}px,-50%,0)`;
      }
    }
    let magazineSize = Math.max(1, Math.min(60, weapon.magSize | 0 || 30)),
      ammoRounds = Math.max(0, weapon.ammo | 0),
      reserveRounds = Math.max(0, weapon.reserve | 0);
    if (
      (magazineSize !== painted.mag &&
        ((painted.mag = magazineSize),
        (magPips.innerHTML = '<i></i>'.repeat(magazineSize)),
        (magPipElements = [...magPips.children]),
        (painted.ammo = -1)),
      ammoRounds !== painted.ammo)
    ) {
      painted.ammo = ammoRounds;
      ammoCount.textContent = String(ammoRounds).padStart(2, '0');
      for (let pipIndex = 0; pipIndex < magPipElements.length; pipIndex++)
        magPipElements[pipIndex].className = pipIndex < ammoRounds ? '' : 'off';
    }
    if (reserveRounds !== painted.reserve) {
      painted.reserve = reserveRounds;
      reserveCount.textContent = String(reserveRounds).padStart(3, '0');
    }
    if (weapon.name !== painted.name) {
      painted.name = weapon.name;
      weaponNameLabel.textContent = weapon.name || '';
    }
    let isLowAmmo = ammoRounds <= Math.ceil(magazineSize * 0.27),
      cueText =
        weapon.state === 'reloading'
          ? 'Reloading'
          : ammoRounds === 0
            ? reserveRounds > 0
              ? game.input.touch
                ? 'Reload'
                : 'R \u2014 Reload'
              : 'Empty'
            : isLowAmmo
              ? 'Low ammo'
              : '';
    if (cueText !== painted.cue) {
      painted.cue = cueText;
      ammoCue.textContent = cueText;
      ammoCue.className =
        'h-cue' + (cueText ? ' on' : '') + (ammoRounds === 0 && weapon.state !== 'reloading' ? ' urgent' : '');
    }
    if (isLowAmmo !== painted.low) {
      painted.low = isLowAmmo;
      ammoPanel.classList.toggle('low', isLowAmmo);
    }
    let healthValue = Math.max(0, Math.ceil(player.health)),
      isHurt = player.health < player.maxHealth - 0.5;
    if (healthValue !== painted.hp) {
      painted.hp = healthValue;
      healthNumber.textContent = String(healthValue);
      let filledSegments = Math.ceil((healthValue / player.maxHealth) * healthSegments.length);
      if (filledSegments !== painted.hpSeg) {
        painted.hpSeg = filledSegments;
        for (let segmentIndex = 0; segmentIndex < healthSegments.length; segmentIndex++)
          healthSegments[segmentIndex].className = segmentIndex < filledSegments ? '' : 'off';
        healthPanel.classList.toggle('crit', filledSegments <= 3);
      }
    }
    if (isHurt !== painted.hurt) {
      painted.hurt = isHurt;
      healthPanel.classList.toggle('on', isHurt);
    }
    for (let damageArc of damageArcs) {
      if (damageArc.life <= 0) {
        if (damageArc.op !== 0) {
          damageArc.op = 0;
          damageArc.el.style.opacity = '0';
        }
        continue;
      }
      damageArc.life -= deltaTime;
      let arcAngleRadians = Math.atan2(damageArc.src.x - player.pos.x, -(damageArc.src.z - player.pos.z)) + player.yaw,
        arcAngleDegrees = Math.round((arcAngleRadians * 180) / Math.PI);
      if (arcAngleDegrees !== damageArc.rot) {
        damageArc.rot = arcAngleDegrees;
        damageArc.el.style.transform = `translate(-50%,-50%) rotate(${arcAngleDegrees}deg)`;
      }
      let arcOpacity = Math.round(Math.min(1, Math.max(0, damageArc.life / 0.6)) * 20) / 20;
      if (arcOpacity !== damageArc.op) {
        damageArc.op = arcOpacity;
        damageArc.el.style.opacity = String(arcOpacity);
      }
    }
    if (typedChars < currentObjective.length) {
      typeAccumulator += deltaTime * 46;
      let visibleChars = Math.min(currentObjective.length, Math.floor(typeAccumulator));
      if (visibleChars !== typedChars) {
        typedChars = visibleChars;
        objectiveText.textContent = currentObjective.slice(0, visibleChars);
      }
    }
    if (warningSeconds > 0) {
      warningSeconds -= deltaTime;
      if (warningSeconds <= 0) {
        warningBanner.classList.remove('on');
      }
    }
    if (messageSeconds > 0) {
      messageSeconds -= deltaTime;
      if (messageSeconds <= 0) {
        messageBanner.classList.remove('on');
      }
    }
    for (let feedIndex = feedEntries.length - 1; feedIndex >= 0; feedIndex--) {
      let feedEntry = feedEntries[feedIndex];
      feedEntry.life -= deltaTime;
      if (feedEntry.life <= 0) {
        feedEntry.el.remove();
        feedEntries.splice(feedIndex, 1);
      } else if (feedEntry.life < 0.6 && !feedEntry.out) {
        feedEntry.out = true;
        feedEntry.el.classList.add('out');
      }
    }
  }
  function updateRadio(deltaTime) {
    if (!activeRadioLine) {
      if (!radioQueue.length) return;
      activeRadioLine = radioQueue.shift();
      typedRadioChars = 0;
      radioTypeAccumulator = 0;
      radioHoldSeconds = activeRadioLine.secs;
      commsText.textContent = '';
      commsBox.classList.add('on');
      game.events.emit('radio:line', { text: activeRadioLine.text });
    }
    let lineText = activeRadioLine.text;
    if (typedRadioChars < lineText.length) {
      radioTypeAccumulator += deltaTime * 58;
      let shownChars = Math.min(lineText.length, Math.floor(radioTypeAccumulator));
      if (shownChars !== typedRadioChars) {
        typedRadioChars = shownChars;
        commsText.textContent = lineText.slice(0, shownChars);
      }
    } else {
      radioHoldSeconds -= deltaTime;
      if (radioHoldSeconds <= 0) {
        activeRadioLine = null;
        radioQueue.length || commsBox.classList.remove('on');
      }
    }
  }
  return (relayout(), hud);
}
