// keyboard action bindings, look sensitivity and createInput
var keyboardActionBindings = {
    KeyW: 'forward',
    KeyS: 'back',
    KeyA: 'left',
    KeyD: 'right',
    Space: 'jump',
    ShiftLeft: 'sprint',
    ShiftRight: 'sprint',
    KeyC: 'crouch',
    ControlLeft: 'crouch',
    ControlRight: 'crouch',
    KeyR: 'reload',
    KeyE: 'interact',
    Digit1: 'weapon1',
    Digit2: 'weapon2',
    // No effect today: Melee input (F, V, middle button, RB, R3); nothing reads it (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
    KeyF: 'melee',
    KeyV: 'melee',
    Escape: 'pause',
    KeyP: 'pause',
    KeyQ: 'switch',
    Enter: 'fire',
    NumpadEnter: 'fire',
    ArrowLeft: 'turnL',
    ArrowRight: 'turnR',
    ArrowUp: 'turnU',
    ArrowDown: 'turnD',
    KeyJ: 'turnL',
    KeyL: 'turnR',
    KeyI: 'turnU',
    KeyK: 'turnD',
  },
  mouseLookRadiansPerPixel = 0.0021,
  touchLookRadiansPerPixel = 0.0052,
  keyboardTurnRadiansPerSecond = 2.1,
  gamepadLookGain = 3,
  touchStickRadiusPixels = 58,
  weaponRequestCapacity = 8,
  // Weapon-switch actions and the request each appends to input.weaponRequests (contract: contracts/input-bindings.md).
  weaponRequestKinds = { weapon1: 'rifle', weapon2: 'pistol', switch: 'toggle' },
  // Pixel-mode wheel: each wheelNotchPixels of |deltaY| is one notch; the accumulator resets after wheelIdleResetMs quiet.
  wheelNotchPixels = 50,
  wheelIdleResetMs = 200,
  alwaysActiveActions = { pause: 1 };
export function createInput(game) {
  let viewElement = (game.renderer && game.renderer.domElement) || document.getElementById('view'),
    uiElement = document.getElementById('ui'),
    heldActions = new Set(),
    pressedActions = new Set(),
    actionSources = { key: new Set(), mouse: new Set(), touch: new Set(), pad: new Set() },
    gameplayEnabled = false,
    everLocked = false,
    lockRequestTime = 0,
    // No effect today: lock-failure counter, incremented and reset but never read (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
    lockFailureCount = 0,
    // No effect today: mouse-button bitmask, written on press/release/clear but never read (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
    mouseButtonMask = 0,
    modeListeners = [],
    state = {
      move: { x: 0, y: 0 },
      look: { dx: 0, dy: 0 },
      fire: false,
      ads: false,
      sprint: false,
      crouch: false,
      locked: false,
      touch: false,
      gamepad: false,
      sensitivity: 1,
      invertY: false,
      mode: 'lock',
      weaponRequests: new Array(weaponRequestCapacity).fill(null),
      weaponRequestCount: 0,
      down(action) {
        return heldActions.has(action) && (gameplayEnabled || alwaysActiveActions[action] === 1);
      },
      pressed(action) {
        return pressedActions.has(action) && (gameplayEnabled || alwaysActiveActions[action] === 1);
      },
      update: updateInput,
      endFrame: endFrame,
      requestLock: requestMouseLock,
      exitLock: exitMouseLock,
      setGameplay(enabled) {
        enabled = !!enabled;
        if (enabled !== gameplayEnabled) {
          gameplayEnabled = enabled;
          enabled || clearAllInputs();
          if (touchControls) {
            touchControls.root.classList.toggle('on', enabled && state.touch);
          }
        }
      },
      setPrompt(showPrompt) {
        if (touchControls) {
          touchControls.btn.interact.classList.toggle('on', !!showPrompt);
        }
      },
      onModeChange(listener) {
        modeListeners.push(listener);
      },
      describeMode() {
        return state.mode === 'touch'
          ? 'Touch controls active'
          : state.mode === 'drag'
            ? 'Mouse capture unavailable \u2014 move the mouse to look, rest it at a screen edge to keep turning \xB7 click fires \xB7 arrows or IJKL also turn'
            : state.locked
              ? 'Mouse captured \u2014 Esc releases it'
              : 'Click the view to capture the mouse';
      },
    };
  function setMode(mode) {
    if (state.mode !== mode) {
      state.mode = mode;
      for (let listener of modeListeners)
        try {
          listener(mode);
        } catch (error) {
          console.error(error);
        }
    }
  }
  function setActionHeld(source, action, held) {
    if (!action) return;
    let deviceSet = actionSources[source];
    if (held) {
      if (deviceSet.has(action)) return;
      deviceSet.add(action);
      // Weapon switch uses this per-device press edge, not the global heldActions edge: pressing LB while
      // Q is still held must still count, and the global edge would swallow it.
      appendWeaponRequest(weaponRequestKinds[action]);
      heldActions.has(action) || (heldActions.add(action), pressedActions.add(action));
    } else {
      if (!deviceSet.delete(action)) return;
      if (
        !actionSources.key.has(action) &&
        !actionSources.mouse.has(action) &&
        !actionSources.touch.has(action) &&
        !actionSources.pad.has(action)
      ) {
        heldActions.delete(action);
      }
    }
  }
  function appendWeaponRequest(kind) {
    if (!kind || !gameplayEnabled || state.weaponRequestCount >= weaponRequestCapacity) return;
    state.weaponRequests[state.weaponRequestCount] = kind;
    state.weaponRequestCount += 1;
  }
  function clearAllInputs() {
    for (let deviceName in actionSources) actionSources[deviceName].clear();
    heldActions.clear();
    state.weaponRequestCount = 0;
    mouseButtonMask = 0;
    adsToggled = false;
    if (touchControls) {
      touchControls.btn.ads.classList.remove('active');
      resetStick();
      lookTouchId = -1;
      fireTouchId = -1;
    }
  }
  addEventListener('keydown', (keyEvent) => {
    let action = keyboardActionBindings[keyEvent.code];
    if (!action) return;
    let target = keyEvent.target;
    (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) ||
      (target &&
        target.tagName === 'BUTTON' &&
        (keyEvent.code === 'Space' || keyEvent.code === 'Enter' || keyEvent.code === 'NumpadEnter')) ||
      (gameplayEnabled &&
        (keyEvent.code === 'Space' || keyEvent.code.startsWith('Arrow') || keyEvent.code === 'ControlLeft') &&
        keyEvent.preventDefault(),
      !keyEvent.repeat && setActionHeld('key', action, true));
  });
  addEventListener('keyup', (keyEvent) => {
    setActionHeld('key', keyboardActionBindings[keyEvent.code], false);
  });
  addEventListener('blur', () => {
    clearAllInputs();
  });
  // No effect today: Melee input (F, V, middle button, RB, R3); nothing reads it (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
  let mouseButtonAction = (button) => (button === 0 ? 'fire' : button === 2 ? 'ads' : button === 1 ? 'melee' : null);
  viewElement.addEventListener('mousedown', (mouseEvent) => {
    if (!(state.touch && performance.now() - lastTouchTime < 800) && gameplayEnabled) {
      if (!state.locked && state.mode === 'lock') {
        requestMouseLock();
        mouseEvent.preventDefault();
        return;
      }
      mouseButtonMask |= 1 << mouseEvent.button;
      setActionHeld('mouse', mouseButtonAction(mouseEvent.button), true);
      mouseEvent.preventDefault();
    }
  });
  addEventListener('mouseup', (mouseEvent) => {
    mouseButtonMask &= ~(1 << mouseEvent.button);
    setActionHeld('mouse', mouseButtonAction(mouseEvent.button), false);
  });
  addEventListener('contextmenu', (contextMenuEvent) => {
    if (contextMenuEvent.target === viewElement || gameplayEnabled) {
      contextMenuEvent.preventDefault();
    }
  });
  addEventListener('mousemove', (mouseEvent) => {
    if (
      gameplayEnabled &&
      (state.mode === 'drag' &&
        ((x = mouseEvent.clientX / Math.max(1, innerWidth)),
        (y = mouseEvent.clientY / Math.max(1, innerHeight)),
        (pointerInWindow = true)),
      state.locked || state.mode === 'drag')
    ) {
      let movementX = mouseEvent.movementX || 0,
        movementY = mouseEvent.movementY || 0;
      if (Math.abs(movementX) > 400 || Math.abs(movementY) > 400) return;
      state.look.dx += movementX * mouseLookRadiansPerPixel * state.sensitivity;
      state.look.dy += movementY * mouseLookRadiansPerPixel * state.sensitivity * (state.invertY ? -1 : 1);
    }
  });
  // Wheel switching works with or without pointer lock (the drag fallback never locks), so state.locked is not checked.
  let wheelPixels = 0,
    wheelLastTime = 0;
  function onWheel(wheelEvent) {
    // Outside gameplay the page keeps its normal wheel scrolling; menus are unaffected.
    if (!gameplayEnabled) return;
    wheelEvent.preventDefault();
    let deltaY = wheelEvent.deltaY;
    if (deltaY === 0) return;
    if (wheelEvent.deltaMode) {
      appendWeaponRequest('toggle');
      return;
    }
    let now = performance.now();
    if (now - wheelLastTime > wheelIdleResetMs) wheelPixels = 0;
    wheelLastTime = now;
    wheelPixels += Math.abs(deltaY);
    while (wheelPixels >= wheelNotchPixels) {
      wheelPixels -= wheelNotchPixels;
      appendWeaponRequest('toggle');
    }
  }
  addEventListener('wheel', onWheel, { passive: false });
  document.addEventListener('pointerlockchange', () => {
    if (((state.locked = document.pointerLockElement === viewElement), state.locked)) {
      everLocked = true;
      lockRequestTime = 0;
      lockFailureCount = 0;
      state.touch || setMode('lock');
    } else {
      actionSources.mouse.clear();
      heldActions.delete('fire');
      heldActions.delete('ads');
      for (let action of actionSources.key) heldActions.add(action);
      mouseButtonMask = 0;
    }
    game.events.emit('input:lock', { locked: state.locked });
  });
  document.addEventListener('pointerlockerror', () => handleLockFailure());
  let x = 0.5,
    y = 0.5,
    pointerInWindow = false;
  document.addEventListener('mouseleave', () => {
    pointerInWindow = false;
  });
  function handleLockFailure() {
    lockRequestTime = 0;
    if (!(state.locked || state.touch)) {
      lockFailureCount++;
      everLocked || setMode('drag');
    }
  }
  function requestMouseLock() {
    if (!(state.touch || state.locked)) {
      if (!viewElement.requestPointerLock) {
        handleLockFailure();
        return;
      }
      try {
        lockRequestTime = performance.now();
        let lockPromise = viewElement.requestPointerLock();
        if (lockPromise && lockPromise.catch) {
          lockPromise.catch(() => handleLockFailure());
        }
      } catch {
        handleLockFailure();
      }
      try {
        viewElement.focus({ preventScroll: true });
      } catch {}
    }
  }
  function exitMouseLock() {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {}
  }
  let touchControls = null,
    lastTouchTime = 0,
    stickTouchId = -1,
    stickStartX = 0,
    stickStartY = 0,
    stickX = 0,
    stickY = 0,
    lookTouchId = -1,
    lookLastX = 0,
    lookLastY = 0,
    fireTouchId = -1,
    fireLastX = 0,
    fireLastY = 0,
    adsToggled = false;
  function buildTouchControls() {
    let touchRoot = document.createElement('div');
    touchRoot.className = 'touch';
    touchRoot.innerHTML =
      '<div class="t-stick"><i class="t-ring"></i><i class="t-nub"></i></div><button class="t-btn t-fire" data-a="fire" aria-label="Fire"><span>FIRE</span></button><button class="t-btn t-ads" data-a="ads" aria-label="Aim"><span>AIM</span></button><button class="t-btn t-reload" data-a="reload" aria-label="Reload"><span>RLD</span></button><button class="t-btn t-jump" data-a="jump" aria-label="Jump"><span>JUMP</span></button><button class="t-btn t-interact" data-a="interact" aria-label="Interact"><span>USE</span></button><button class="t-btn t-pause" data-a="pause" aria-label="Pause"><span>II</span></button><button class="t-btn t-swap" data-a="switch" aria-label="Switch weapon" style="width:54px;height:54px;right:calc(96px + var(--sar));bottom:calc(196px + var(--sab))"><span>SWAP</span></button>';
    uiElement.appendChild(touchRoot);
    let findElement = (selector) => touchRoot.querySelector(selector),
      controls = {
        root: touchRoot,
        stick: findElement('.t-stick'),
        nub: findElement('.t-nub'),
        btn: {
          fire: findElement('.t-fire'),
          ads: findElement('.t-ads'),
          reload: findElement('.t-reload'),
          switch: findElement('.t-swap'),
          jump: findElement('.t-jump'),
          interact: findElement('.t-interact'),
          pause: findElement('.t-pause'),
        },
      };
    for (let buttonName in controls.btn) {
      let button = controls.btn[buttonName];
      button.addEventListener(
        'touchstart',
        (touchEvent) => {
          touchEvent.preventDefault();
          touchEvent.stopPropagation();
          lastTouchTime = performance.now();
          let firstTouch = touchEvent.changedTouches[0];
          if (buttonName === 'ads') {
            adsToggled = !adsToggled;
            button.classList.toggle('active', adsToggled);
            return;
          }
          if (buttonName === 'fire') {
            fireTouchId = firstTouch.identifier;
            fireLastX = firstTouch.clientX;
            fireLastY = firstTouch.clientY;
          }
          button.classList.add('active');
          setActionHeld('touch', buttonName, true);
        },
        { passive: false },
      );
      let handleTouchEnd = (touchEvent) => {
        if ((touchEvent.preventDefault(), touchEvent.stopPropagation(), buttonName !== 'ads')) {
          if (buttonName === 'fire') {
            let fireTouchEnded = false;
            for (let touchPoint of touchEvent.changedTouches) {
              if (touchPoint.identifier === fireTouchId) {
                fireTouchEnded = true;
              }
            }
            if (!fireTouchEnded) return;
            fireTouchId = -1;
          }
          button.classList.remove('active');
          setActionHeld('touch', buttonName, false);
        }
      };
      button.addEventListener('touchend', handleTouchEnd, { passive: false });
      button.addEventListener('touchcancel', handleTouchEnd, { passive: false });
      button.addEventListener(
        'touchmove',
        (touchEvent) => {
          if ((touchEvent.preventDefault(), buttonName === 'fire'))
            for (let touchPoint of touchEvent.changedTouches) {
              if (touchPoint.identifier === fireTouchId) {
                applyTouchLook(touchPoint.clientX - fireLastX, touchPoint.clientY - fireLastY);
                fireLastX = touchPoint.clientX;
                fireLastY = touchPoint.clientY;
              }
            }
        },
        { passive: false },
      );
      button.addEventListener('contextmenu', (contextMenuEvent) => contextMenuEvent.preventDefault());
    }
    return controls;
  }
  function applyTouchLook(deltaX, deltaY) {
    state.look.dx += deltaX * touchLookRadiansPerPixel * state.sensitivity;
    state.look.dy += deltaY * touchLookRadiansPerPixel * state.sensitivity * (state.invertY ? -1 : 1);
  }
  function enableTouchMode() {
    state.touch ||
      ((state.touch = true),
      exitMouseLock(),
      touchControls || (touchControls = buildTouchControls()),
      touchControls.root.classList.toggle('on', gameplayEnabled),
      document.documentElement.classList.add('is-touch'),
      setMode('touch'));
  }
  function resetStick() {
    stickTouchId = -1;
    stickX = stickY = 0;
    if (touchControls) {
      touchControls.stick.classList.remove('on');
    }
  }
  addEventListener(
    'touchstart',
    () => {
      lastTouchTime = performance.now();
      enableTouchMode();
    },
    { passive: true, capture: true },
  );
  viewElement.addEventListener(
    'touchstart',
    (touchEvent) => {
      if ((touchEvent.preventDefault(), !!gameplayEnabled))
        for (let touchPoint of touchEvent.changedTouches) {
          if (touchPoint.clientX < innerWidth * 0.45 && stickTouchId < 0) {
            stickTouchId = touchPoint.identifier;
            stickStartX = touchPoint.clientX;
            stickStartY = touchPoint.clientY;
            stickX = stickY = 0;
            if (touchControls) {
              touchControls.stick.style.transform = `translate3d(${stickStartX}px,${stickStartY}px,0)`;
              touchControls.nub.style.transform = 'translate3d(0,0,0)';
              touchControls.stick.classList.add('on');
            }
          } else if (lookTouchId < 0) {
            lookTouchId = touchPoint.identifier;
            lookLastX = touchPoint.clientX;
            lookLastY = touchPoint.clientY;
          }
        }
    },
    { passive: false },
  );
  viewElement.addEventListener(
    'touchmove',
    (touchEvent) => {
      if ((touchEvent.preventDefault(), !!gameplayEnabled))
        for (let touchPoint of touchEvent.changedTouches)
          if (touchPoint.identifier === stickTouchId) {
            let deltaX = touchPoint.clientX - stickStartX,
              deltaY = touchPoint.clientY - stickStartY,
              distance = Math.hypot(deltaX, deltaY);
            if (distance > touchStickRadiusPixels) {
              deltaX *= touchStickRadiusPixels / distance;
              deltaY *= touchStickRadiusPixels / distance;
            }
            stickX = deltaX / touchStickRadiusPixels;
            stickY = -deltaY / touchStickRadiusPixels;
            if (touchControls) {
              touchControls.nub.style.transform = `translate3d(${deltaX.toFixed(1)}px,${deltaY.toFixed(1)}px,0)`;
            }
          } else {
            if (touchPoint.identifier === lookTouchId) {
              applyTouchLook(touchPoint.clientX - lookLastX, touchPoint.clientY - lookLastY);
              lookLastX = touchPoint.clientX;
              lookLastY = touchPoint.clientY;
            }
          }
    },
    { passive: false },
  );
  let handleViewTouchEnd = (touchEvent) => {
    for (let touchPoint of touchEvent.changedTouches) {
      if (touchPoint.identifier === stickTouchId) {
        resetStick();
      } else if (touchPoint.identifier === lookTouchId) {
        lookTouchId = -1;
      }
    }
  };
  viewElement.addEventListener('touchend', handleViewTouchEnd, { passive: false });
  viewElement.addEventListener('touchcancel', handleViewTouchEnd, { passive: false });
  let gamepadButtonActions = {
      0: 'jump',
      1: 'crouch',
      2: 'reload',
      3: 'interact',
      4: 'switch',
      // No effect today: Melee input (F, V, middle button, RB, R3); nothing reads it (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).
      5: 'melee',
      6: 'ads',
      7: 'fire',
      9: 'pause',
      10: 'sprint',
      11: 'melee',
    },
    gamepadSupported = typeof navigator < 'u' && !!navigator.getGamepads,
    gamepadMoveX = 0,
    gamepadMoveY = 0,
    applyDeadzone = (value) => {
      let absValue = Math.abs(value);
      return absValue < 0.16 ? 0 : (Math.sign(value) * (absValue - 0.16)) / 0.84;
    };
  function pollGamepad(dt) {
    if (((gamepadMoveX = gamepadMoveY = 0), !gamepadSupported)) return;
    let gamepads;
    try {
      gamepads = navigator.getGamepads();
    } catch {
      gamepadSupported = false;
      return;
    }
    let gamepad = null;
    for (let i = 0; gamepads && i < gamepads.length; i++)
      if (gamepads[i] && gamepads[i].connected && gamepads[i].mapping === 'standard') {
        gamepad = gamepads[i];
        break;
      }
    if (!gamepad) {
      if (state.gamepad) {
        state.gamepad = false;
        actionSources.pad.clear();
      }
      return;
    }
    state.gamepad = true;
    gamepadMoveX = applyDeadzone(gamepad.axes[0] || 0);
    gamepadMoveY = -applyDeadzone(gamepad.axes[1] || 0);
    let rightStickX = applyDeadzone(gamepad.axes[2] || 0),
      rightStickY = applyDeadzone(gamepad.axes[3] || 0);
    if (gameplayEnabled) {
      state.look.dx += rightStickX * Math.abs(rightStickX) * gamepadLookGain * dt * state.sensitivity;
      state.look.dy +=
        rightStickY * Math.abs(rightStickY) * gamepadLookGain * 0.7 * dt * state.sensitivity * (state.invertY ? -1 : 1);
    }
    for (let buttonIndex in gamepadButtonActions) {
      let gamepadButton = gamepad.buttons[buttonIndex];
      setActionHeld(
        'pad',
        gamepadButtonActions[buttonIndex],
        !!gamepadButton && (gamepadButton.pressed || gamepadButton.value > 0.4),
      );
    }
  }
  function updateInput(dt) {
    if (
      (pollGamepad(dt),
      lockRequestTime && performance.now() - lockRequestTime > 1200 && !state.locked && handleLockFailure(),
      state.mode === 'drag' && gameplayEnabled && pointerInWindow && !state.locked)
    ) {
      let edgeTurnX = x < 0.12 ? -(0.12 - x) / 0.12 : x > 0.88 ? (x - 0.88) / 0.12 : 0,
        edgeTurnY = y < 0.1 ? -(0.1 - y) / 0.1 : y > 0.9 ? (y - 0.9) / 0.1 : 0;
      state.look.dx += edgeTurnX * 2.4 * dt * state.sensitivity;
      state.look.dy += edgeTurnY * 1.2 * dt * state.sensitivity * (state.invertY ? -1 : 1);
    }
    let moveX = 0,
      moveY = 0,
      sprintHeld = false;
    if (gameplayEnabled) {
      moveX = (heldActions.has('right') ? 1 : 0) - (heldActions.has('left') ? 1 : 0);
      moveY = (heldActions.has('forward') ? 1 : 0) - (heldActions.has('back') ? 1 : 0);
      sprintHeld = heldActions.has('sprint');
      if (stickTouchId >= 0) {
        moveX += stickX;
        moveY += stickY;
        if (Math.hypot(stickX, stickY) > 0.93 && stickY > 0.8) {
          sprintHeld = true;
        }
      }
      moveX += gamepadMoveX;
      moveY += gamepadMoveY;
      let moveMagnitude = Math.hypot(moveX, moveY);
      if (moveMagnitude > 1) {
        moveX /= moveMagnitude;
        moveY /= moveMagnitude;
      }
      let turnX = (heldActions.has('turnR') ? 1 : 0) - (heldActions.has('turnL') ? 1 : 0),
        turnY = (heldActions.has('turnD') ? 1 : 0) - (heldActions.has('turnU') ? 1 : 0);
      if (turnX) {
        state.look.dx += turnX * keyboardTurnRadiansPerSecond * dt;
      }
      if (turnY) {
        state.look.dy += turnY * keyboardTurnRadiansPerSecond * 0.6 * dt;
      }
    }
    state.move.x = moveX;
    state.move.y = moveY;
    state.fire = gameplayEnabled && heldActions.has('fire');
    state.ads = gameplayEnabled && (heldActions.has('ads') || adsToggled);
    state.sprint = gameplayEnabled && sprintHeld;
    state.crouch = gameplayEnabled && heldActions.has('crouch');
  }
  function endFrame() {
    pressedActions.clear();
    state.weaponRequestCount = 0;
    state.look.dx = 0;
    state.look.dy = 0;
  }
  return state;
}
