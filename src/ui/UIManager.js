/**
 * src/ui/UIManager.js
 * Kompleksowy menedżer interfejsu użytkownika (Dark Architectural Blueprint UI)
 * łączący kontrolki z index.html z silnikiem 3D Viewer.js oraz poziomami (levelsSpec.js).
 */

import { ROOMS_SPEC } from '../data/houseSpec.js';
import { HEAT_PUMP_VARIANTS, getHeatPumpVariant } from '../data/heatPumpSimSpec.js?v=20261228a';
import {
  LEVELS,
  WHOLE_BUILDING,
  getLevel,
  getRoomsForLevel,
  levelKeyForClipY,
} from '../data/levelsSpec.js';
import { ArchiveModal } from './ArchiveModal.js';
import { RenovationModal } from './RenovationModal.js';

export class UIManager {
  constructor(viewer) {
    this.viewer = viewer;
    this.archiveModal = new ArchiveModal();
    this.renovationModal = new RenovationModal(viewer, this);

    this.panelStates = {
      top: false,
      left: false,
      right: false,
      bottom: false,
    };
    this.zenMode = false;

    this.currentLevelKey = 'all';
    this.currentViewMode = 'level'; // 'level' | 'room'

    this.initCallbacks();
    this.bindSidebarToggle();
    this.bindSectionAccordions();
    this.bindZenAndFullscreen();
    this.bindModeButtons();
    this.bindHeatPumpControls();
    this.bindSlidersAndCuts();
    this.bindLayerCheckboxes();
    this.bindCameraPresets();
    this.bindWalkControls();
    this.bindMeasureTool();
    this.bindInspectorActions();
    this.bindDetailsNavigation();
    this.bindMoreMenu();
    this.bindMobileNavigation();

    // Renderowanie selektora kondygnacji i inicjalizacja widoku (domyślnie cały budynek bez cięcia)
    this.renderLevelPicker();
    this.selectLevel('all', true);
  }

  initCallbacks() {
    this.viewer.callbacks.onRoomSelected = (roomSpec) => {
      this.showRoomDetails(roomSpec);
    };

    this.viewer.callbacks.onEraChanged = () => {
      this.syncRenovationUI();
      if (this.currentViewMode === 'room') {
        this.showLevelDetails(this.currentLevelKey);
      } else {
        this.showLevelDetails(this.currentLevelKey);
      }
    };

    this.viewer.callbacks.onPinClicked = (ch) => {
      this.focusOnRenovationChange(ch, this.viewer.showRenovationDiff);
    };

    this.viewer.callbacks.onSunUpdate = (tel) => {
      this.updateSunTelemetryUI(tel);
    };

    this.viewer.callbacks.onMeasureUpdate = (data) => {
      const statusEl = document.getElementById('measure-status');
      const resultEl = document.getElementById('measure-result');
      const deltasEl = document.getElementById('measure-deltas');

      if (!data) {
        if (statusEl) statusEl.textContent = 'Kliknij pierwszy punkt na dowolnym elemencie budynku...';
        if (resultEl) resultEl.textContent = '0,00 m';
        if (deltasEl) deltasEl.textContent = 'ΔX: 0.00 m | ΔY: 0.00 m | ΔZ: 0.00 m';
        return;
      }

      if (statusEl && data.statusText) {
        statusEl.textContent = data.statusText;
      }
      if (!data.firstPointOnly && typeof data.total === 'number') {
        if (resultEl) resultEl.textContent = `${data.total.toFixed(2).replace('.', ',')} m`;
        if (deltasEl) {
          deltasEl.textContent = `ΔX: ${data.dx.toFixed(2)} m | ΔY: ${data.dy.toFixed(2)} m | ΔZ: ${data.dz.toFixed(2)} m`;
        }
      }
    };

    this.viewer.callbacks.onWalkHudUpdate = (hud) => {
      const floorEl = document.getElementById('hud-floor-name');
      const elevEl = document.getElementById('hud-elevation');
      const noclipEl = document.getElementById('hud-noclip-state');
      const perspBadgeEl = document.getElementById('hud-perspective-badge');
      const stanceBadgeEl = document.getElementById('hud-stance-badge');
      const lockHintEl = document.getElementById('hud-pointerlock-hint');
      const doorPromptEl = document.getElementById('walk-door-prompt');

      const perspBtn = document.getElementById('btn-walk-perspective');
      const crouchBtn = document.getElementById('btn-walk-crouch');
      const autoDoorsBtn = document.getElementById('btn-walk-autodoors');
      const audioBtn = document.getElementById('btn-walk-audio');
      const autoBtn = document.getElementById('btn-hud-autopilot');
      const autoHeaderBtn = document.getElementById('btn-autopilot-header');
      const noclipBtn = document.getElementById('btn-hud-noclip');

      if (floorEl) floorEl.textContent = hud.floorName;
      if (elevEl) elevEl.textContent = hud.elevationText;
      if (noclipEl) noclipEl.textContent = hud.noclip ? 'ON' : 'OFF';

      if (perspBadgeEl) {
        perspBadgeEl.textContent = hud.firstPerson ? 'FPP' : 'TPP';
        perspBadgeEl.classList.toggle('is-tpp', !hud.firstPerson);
      }
      if (stanceBadgeEl) {
        stanceBadgeEl.classList.toggle('hidden', !hud.isCrouching);
      }
      if (lockHintEl) {
        const isCoarse = window.matchMedia?.('(pointer: coarse)')?.matches;
        lockHintEl.classList.toggle('hidden', Boolean(hud.pointerLocked || isCoarse));
      }
      if (doorPromptEl) {
        const showDoor = Boolean(hud.walkMode && hud.doorPrompt);
        if (showDoor) doorPromptEl.textContent = hud.doorPrompt;
        doorPromptEl.classList.toggle('hidden', !showDoor);
      }

      if (perspBtn) {
        perspBtn.textContent = hud.firstPerson ? '🎥 TPP [C]' : '👁️ FPP [C]';
        perspBtn.classList.toggle('active', !hud.firstPerson);
      }
      if (crouchBtn) crouchBtn.classList.toggle('active', Boolean(hud.isCrouching));
      if (autoDoorsBtn) autoDoorsBtn.classList.toggle('active', Boolean(hud.autoDoors));
      if (audioBtn) {
        audioBtn.textContent = hud.audioMuted ? '🔇 Wyciszone [M]' : '🔊 Dźwięk [M]';
        audioBtn.classList.toggle('active', !hud.audioMuted);
      }
      if (autoBtn) autoBtn.classList.toggle('active', Boolean(hud.autopilot));
      if (autoHeaderBtn) autoHeaderBtn.classList.toggle('active', Boolean(hud.autopilot));
      if (noclipBtn) noclipBtn.classList.toggle('active', Boolean(hud.noclip));

      this.syncWalkHudVisibility(hud.walkMode);
    };

    this.viewer.cameraManager.onWalkExitCallback = () => {
      this.syncWalkHudVisibility(false);
    };
  }

  // =========================================================================
  // SELEKTOR KONDYGNACJI I KARTA SZCZEGÓŁÓW (LEWY -> PRAWY PANEL)
  // =========================================================================

  renderLevelPicker() {
    const container = document.getElementById('level-picker');
    if (!container) return;
    container.innerHTML = '';

    const allItems = [...LEVELS, WHOLE_BUILDING];
    allItems.forEach((lvl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-btn';
      btn.setAttribute('data-level-key', lvl.key);
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');

      if (lvl.key === WHOLE_BUILDING.key) {
        btn.innerHTML = `
          <div class="level-info">
            <span class="level-name">${lvl.name}</span>
            <span class="level-meta">Wszystkie poziomy</span>
          </div>
          <span class="level-badge">3D</span>
        `;
      } else {
        btn.innerHTML = `
          <div class="level-info">
            <span class="level-name">${lvl.name}</span>
            <span class="level-meta">${lvl.projElev} m · ${lvl.area2026.toFixed(1)} m²</span>
          </div>
          <span class="level-arrow">›</span>
        `;
      }

      btn.addEventListener('click', () => {
        this.selectLevel(lvl.key, true);
      });

      container.appendChild(btn);
    });
  }

  selectLevel(levelKey, applyCut = true) {
    this.currentLevelKey = levelKey;

    // Aktualizacja aktywnego przycisku w selektorze po lewej stronie
    const buttons = document.querySelectorAll('#level-picker .level-btn');
    buttons.forEach((b) => {
      const isActive = b.getAttribute('data-level-key') === levelKey;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-checked', isActive ? 'true' : 'false');
    });

    const level = getLevel(levelKey);

    // Dynamiczny przekrój poziomy 3D
    if (applyCut && typeof level.clipY === 'number') {
      const cutY = document.getElementById('slider-cut-y');
      const valY = document.getElementById('val-cut-y');
      if (level.key === WHOLE_BUILDING.key) {
        this.viewer.sectionManager.setClipY(12.5);
        if (cutY) cutY.value = '11.5';
        if (valY) valY.textContent = 'WYŁ.';
      } else {
        this.viewer.sectionManager.setClipY(level.clipY);
        if (cutY) cutY.value = String(level.clipY);
        if (valY) valY.textContent = `Y = +${level.clipY.toFixed(2)} m`;
      }
    }

    // Wyświetlenie karty szczegółów kondygnacji w prawym panelu
    this.showLevelDetails(levelKey);
  }

  showLevelDetails(levelKey) {
    this.currentViewMode = 'level';
    const levelView = document.getElementById('details-level-view');
    const roomView = document.getElementById('details-room-view');
    const backBtn = document.getElementById('btn-details-back');
    const eyebrow = document.getElementById('details-eyebrow');

    if (roomView) roomView.classList.add('hidden');
    if (levelView) levelView.classList.remove('hidden');
    if (backBtn) backBtn.classList.add('hidden');

    if (levelKey === WHOLE_BUILDING.key) {
      if (eyebrow) eyebrow.textContent = 'Budynek';
      if (levelView) {
        levelView.innerHTML = `
          <div class="details-title-block">
            <span class="chip">Segment B (Północny)</span>
            <h3 class="details-title">Cały budynek</h3>
          </div>

          <div class="stat-grid">
            <div class="stat">
              <span class="stat-label">Pow. całkowita</span>
              <strong class="stat-val gold-text">222,7 m²</strong>
            </div>
            <div class="stat">
              <span class="stat-label">Zabudowa 1966</span>
              <strong class="stat-val">85,17 m²</strong>
            </div>
            <div class="stat">
              <span class="stat-label">Kubatura</span>
              <strong class="stat-val">614,0 m³</strong>
            </div>
          </div>

          <p class="details-desc">
            Modernistyczny segment bliźniaczy (1955 / 1966 / 2026). Tradycyjna konstrukcja murowana
            ze stropami Kleina na belkach stalowych I NP. Wybierz kondygnację po lewej stronie, aby zbadać jej rzut i pomieszczenia.
          </p>

          <span class="group-title mt-8">Kondygnacje budynku</span>
          <div class="rooms-chip-grid">
            ${LEVELS.map(
              (l) => `
              <button class="room-chip" type="button" data-select-level="${l.key}">
                <div class="room-chip-title">
                  <span class="room-name-text">${l.name}</span>
                  <span class="room-code-tag">${l.projElev} m</span>
                </div>
                <strong class="room-area-text">${l.area2026.toFixed(1).replace('.', ',')} m²</strong>
              </button>
            `
            ).join('')}
          </div>
        `;

        levelView.querySelectorAll('[data-select-level]').forEach((btn) => {
          btn.addEventListener('click', () => {
            this.selectLevel(btn.getAttribute('data-select-level'), true);
          });
        });
      }
      return;
    }

    const level = getLevel(levelKey);
    const rooms = getRoomsForLevel(levelKey, this.viewer.eraMode);

    if (eyebrow) {
      const modeTag = this.viewer.eraMode === 'renovation' ? ' · Projekt' : '';
      eyebrow.textContent = `Kondygnacja · ${level.projElev} m${modeTag}`;
    }

    if (levelView) {
      levelView.innerHTML = `
        <div class="details-title-block">
          <span class="chip">${level.projElev} m (Y = ${level.worldY >= 0 ? '+' : ''}${level.worldY.toFixed(2)} m)</span>
          <h3 class="details-title">${level.name}</h3>
        </div>

        <div class="stat-grid">
          <div class="stat">
            <span class="stat-label">Pow. kondygnacji</span>
            <strong class="stat-val gold-text">${level.area2026.toFixed(1).replace('.', ',')} m²</strong>
          </div>
          <div class="stat">
            <span class="stat-label">Wysokość</span>
            <strong class="stat-val">${level.clearHeight.toFixed(2).replace('.', ',')} m</strong>
          </div>
          <div class="stat">
            <span class="stat-label">Pokoje</span>
            <strong class="stat-val">${rooms.length}</strong>
          </div>
        </div>

        <dl class="fact-list">
          <div class="fact">
            <dt>Konstrukcja stropu</dt>
            <dd>${level.structureAbove}</dd>
          </div>
        </dl>

        <p class="details-desc">${level.summary}</p>

        <span class="group-title mt-8">Pomieszczenia tej kondygnacji</span>
        <div class="rooms-chip-grid">
          ${rooms
            .map(
              (r) => `
            <button class="room-chip ${r.id === this.viewer.selectedRoomId ? 'active' : ''}" type="button" data-room-chip="${r.id}">
              <div class="room-chip-title">
                <span class="room-code-tag">${r.code}</span>
                <span class="room-name-text">${r.name}</span>
              </div>
              <strong class="room-area-text">${r.area2026.toFixed(1).replace('.', ',')} m²</strong>
            </button>
          `
            )
            .join('')}
        </div>
      `;

      levelView.querySelectorAll('[data-room-chip]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const roomId = btn.getAttribute('data-room-chip');
          this.viewer.selectRoomById(roomId, true);
        });
      });
    }
  }

  showRoomDetails(roomSpec) {
    this.currentViewMode = 'room';
    const levelView = document.getElementById('details-level-view');
    const roomView = document.getElementById('details-room-view');
    const backBtn = document.getElementById('btn-details-back');
    const backLabel = document.getElementById('details-back-label');
    const eyebrow = document.getElementById('details-eyebrow');

    if (levelView) levelView.classList.add('hidden');
    if (roomView) roomView.classList.remove('hidden');

    const level = getLevel(roomSpec.floorKey);
    this.currentLevelKey = roomSpec.floorKey;

    // Synchronizacja zaznaczenia w selektorze kondygnacji
    document.querySelectorAll('#level-picker .level-btn').forEach((b) => {
      const isActive = b.getAttribute('data-level-key') === roomSpec.floorKey;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-checked', isActive ? 'true' : 'false');
    });

    if (backBtn && backLabel) {
      backBtn.classList.remove('hidden');
      backLabel.textContent = level.name;
    }

    if (eyebrow) {
      eyebrow.textContent = `Pomieszczenie · ${level.name}`;
    }

    this.updateRoomInspector(roomSpec);
  }

  bindDetailsNavigation() {
    const backBtn = document.getElementById('btn-details-back');
    backBtn?.addEventListener('click', () => {
      this.showLevelDetails(this.currentLevelKey);
    });
  }

  // =========================================================================
  // ZARZĄDZANIE PANELAMI I TRYB ZEN
  // =========================================================================

  setPanelCollapsed(panelKey, collapsed) {
    this.panelStates[panelKey] = Boolean(collapsed);

    const map = {
      top: { el: document.getElementById('top-header'), dock: document.getElementById('dock-expand-top') },
      left: { el: document.getElementById('left-sidebar'), dock: document.getElementById('dock-expand-left') },
      right: { el: document.getElementById('right-sidebar'), dock: document.getElementById('dock-expand-right') },
      bottom: { el: document.getElementById('bottom-bar'), dock: document.getElementById('dock-expand-bottom') },
    };

    const item = map[panelKey];
    if (item && item.el) {
      item.el.classList.toggle('collapsed', this.panelStates[panelKey]);
    }

    document.body.classList.toggle('top-collapsed', this.panelStates.top);
    document.body.classList.toggle('bottom-collapsed', this.panelStates.bottom);

    const allCollapsed =
      this.panelStates.top &&
      this.panelStates.left &&
      this.panelStates.right &&
      this.panelStates.bottom;

    this.zenMode = allCollapsed;

    const zenBar = document.getElementById('zen-floating-bar');
    const showZenBar = allCollapsed || this.panelStates.top || Boolean(document.fullscreenElement);
    zenBar?.classList.toggle('hidden', !showZenBar);

    const zenRestoreBtn = document.getElementById('btn-zen-restore');
    if (zenRestoreBtn) {
      zenRestoreBtn.innerHTML = allCollapsed
        ? '👁️ Pokaż panele'
        : '👁️ Ukryj panele';
    }

    const headerZenBtn = document.getElementById('btn-zen-mode');
    headerZenBtn?.classList.toggle('active', allCollapsed);

    Object.entries(map).forEach(([key, objs]) => {
      if (!objs.dock) return;
      if (key === 'top' && showZenBar) {
        objs.dock.classList.toggle('hidden', !this.panelStates.top);
      } else {
        objs.dock.classList.toggle('hidden', !this.panelStates[key]);
      }
    });
  }

  toggleZenMode(forceState) {
    const nextZen = typeof forceState === 'boolean' ? forceState : !this.zenMode;
    this.setPanelCollapsed('top', nextZen);
    this.setPanelCollapsed('left', nextZen);
    this.setPanelCollapsed('right', nextZen);
    this.setPanelCollapsed('bottom', nextZen);
  }

  bindSidebarToggle() {
    document.getElementById('btn-collapse-top')?.addEventListener('click', () => {
      this.setPanelCollapsed('top', true);
    });
    document.getElementById('dock-expand-top')?.addEventListener('click', () => {
      this.setPanelCollapsed('top', false);
    });

    document.getElementById('btn-collapse-left')?.addEventListener('click', () => {
      if (window.innerWidth > 768) {
        this.setPanelCollapsed('left', true);
      }
    });
    document.getElementById('dock-expand-left')?.addEventListener('click', () => {
      this.setPanelCollapsed('left', false);
    });

    document.getElementById('btn-collapse-right')?.addEventListener('click', () => {
      if (window.innerWidth > 768) {
        this.setPanelCollapsed('right', true);
      }
    });
    document.getElementById('dock-expand-right')?.addEventListener('click', () => {
      this.setPanelCollapsed('right', false);
    });

    document.getElementById('btn-collapse-bottom')?.addEventListener('click', () => {
      if (window.innerWidth > 768) {
        this.setPanelCollapsed('bottom', true);
      }
    });
    document.getElementById('dock-expand-bottom')?.addEventListener('click', () => {
      this.setPanelCollapsed('bottom', false);
    });
  }

  bindSectionAccordions() {
    const sections = document.querySelectorAll('[data-collapsible-section]');
    sections.forEach((sec) => {
      const header = sec.querySelector('.section-toggle-header');
      const foldBtn = sec.querySelector('.btn-section-fold');

      const toggleSection = () => {
        const isFolded = sec.classList.toggle('section-folded');
        if (foldBtn) {
          foldBtn.textContent = isFolded ? '▸' : '▾';
        }
      };

      foldBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSection();
      });

      header?.addEventListener('click', (e) => {
        if (e.target.closest('button') && !e.target.closest('.btn-section-fold')) {
          return;
        }
        toggleSection();
      });
    });
  }

  bindZenAndFullscreen() {
    const zenBtn = document.getElementById('btn-zen-mode');
    const zenRestoreBtn = document.getElementById('btn-zen-restore');
    const fsBtn = document.getElementById('btn-fullscreen');
    const zenFsBtn = document.getElementById('btn-zen-fullscreen');
    const autoRotateCamBtn = document.getElementById('btn-autorotate-cam');
    const zenAutoRotateBtn = document.getElementById('btn-zen-autorotate');
    const zenTwinBtn = document.getElementById('btn-zen-twin');
    const zenIsoBtn = document.getElementById('btn-zen-iso');

    zenBtn?.addEventListener('click', () => this.toggleZenMode());
    zenRestoreBtn?.addEventListener('click', () => this.toggleZenMode());

    const syncAutoRotateUI = (active) => {
      autoRotateCamBtn?.classList.toggle('active', active);
      zenAutoRotateBtn?.classList.toggle('active', active);
    };

    const handleToggleAutoRotate = () => {
      const active = this.viewer.cameraManager.toggleAutoRotate();
      syncAutoRotateUI(active);
    };

    autoRotateCamBtn?.addEventListener('click', handleToggleAutoRotate);
    zenAutoRotateBtn?.addEventListener('click', handleToggleAutoRotate);

    const handleToggleFullscreen = async () => {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
          this.toggleZenMode(true);
        } else {
          await document.exitFullscreen();
        }
      } catch (err) {
        this.toggleZenMode(!this.zenMode);
      }
    };

    fsBtn?.addEventListener('click', handleToggleFullscreen);
    zenFsBtn?.addEventListener('click', handleToggleFullscreen);

    document.addEventListener('fullscreenchange', () => {
      const isFs = Boolean(document.fullscreenElement);
      fsBtn?.classList.toggle('active', isFs);
      zenFsBtn?.classList.toggle('active', isFs);
      if (zenFsBtn) {
        zenFsBtn.innerHTML = isFs ? '⛶ Wyjdź' : '⛶ Pełny ekran';
      }
      this.setPanelCollapsed('top', this.panelStates.top);
    });

    zenTwinBtn?.addEventListener('click', () => {
      this.setTwinModeUI(!this.viewer.isTwinMode);
    });

    zenIsoBtn?.addEventListener('click', () => {
      this.viewer.cameraManager.setPreset('iso');
    });

    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const archiveDialog = document.getElementById('archive-modal');
      const renoDialog = document.getElementById('renovation-modal');
      if ((archiveDialog && archiveDialog.open) || (renoDialog && renoDialog.open)) return;

      if (e.code === 'KeyR' && !this.viewer.cameraManager.walkMode) {
        e.preventDefault();
        const nextEra = this.viewer.eraMode === 'renovation' ? '1966' : 'renovation';
        this.setEraModeUI(nextEra);
      } else if (e.code === 'KeyD' && !this.viewer.cameraManager.walkMode) {
        e.preventDefault();
        this.setRenovationDiffUI(!this.viewer.showRenovationDiff);
      } else if (e.code === 'KeyH') {
        e.preventDefault();
        this.toggleZenMode();
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        handleToggleFullscreen();
      } else if (e.code === 'KeyO') {
        if (!this.viewer.cameraManager.walkMode) {
          e.preventDefault();
          handleToggleAutoRotate();
        }
      } else if (e.code === 'KeyB') {
        e.preventDefault();
        this.setTwinModeUI(!this.viewer.isTwinMode);
      } else if (e.code === 'KeyI') {
        if (!this.viewer.cameraManager.walkMode) {
          e.preventDefault();
          this.viewer.cameraManager.setPreset('iso');
        }
      } else if (e.code === 'BracketLeft') {
        e.preventDefault();
        this.setPanelCollapsed('left', !this.panelStates.left);
      } else if (e.code === 'BracketRight') {
        e.preventDefault();
        this.setPanelCollapsed('right', !this.panelStates.right);
      }
    });
  }

  setTwinModeUI(enableTwin) {
    const btnSingle = document.getElementById('btn-mode-single');
    const btnTwin = document.getElementById('btn-mode-twin');
    const zenTwinBtn = document.getElementById('btn-zen-twin');

    btnSingle?.classList.toggle('active', !enableTwin);
    btnTwin?.classList.toggle('active', enableTwin);
    zenTwinBtn?.classList.toggle('active', enableTwin);
    this.viewer.setTwinMode(enableTwin);
  }

  setEraModeUI(era) {
    this.viewer.setEraMode(era);
    this.syncRenovationUI();
  }

  setRenovationDiffUI(enabled) {
    this.viewer.setRenovationDiff(enabled);
    this.syncRenovationUI();
  }

  setRenovationPinsUI(enabled) {
    this.viewer.setRenovationPins(enabled);
    this.syncRenovationUI();
  }

  syncRenovationUI() {
    const era = this.viewer.eraMode;
    const isReno = era === 'renovation';
    const isDiff = Boolean(this.viewer.showRenovationDiff && isReno);
    const isPins = Boolean(this.viewer.showRenovationPins);

    document.getElementById('btn-era-1955')?.classList.toggle('active', era === '1955');
    document.getElementById('btn-era-1966')?.classList.toggle('active', era === '1966');
    document.getElementById('btn-era-renovation')?.classList.toggle('active', isReno);

    document.getElementById('btn-header-existing')?.classList.toggle('active', !isReno);
    document.getElementById('btn-header-renovation')?.classList.toggle('active', isReno);

    const headerDiff = document.getElementById('btn-header-diff');
    const sidebarDiff = document.getElementById('btn-sidebar-diff');
    headerDiff?.classList.toggle('active', isDiff);
    sidebarDiff?.classList.toggle('active', isDiff);
    if (sidebarDiff) sidebarDiff.textContent = isDiff ? '🔴🟢 Diff: WŁ.' : '🔴🟢 Tryb Diff';

    const sidebarPins = document.getElementById('btn-sidebar-pins');
    sidebarPins?.classList.toggle('active', isPins && isReno);
    if (sidebarPins) sidebarPins.textContent = isPins ? '📍 Piny: WŁ.' : '📍 Piny Z1–14';

    this.syncSolarPVUI();
    this.syncHeatPumpUI();

    const diffLegend = document.getElementById('diff-legend');
    diffLegend?.classList.toggle('hidden', !isDiff);

    const sub = document.getElementById('brand-sub-text');
    if (sub) {
      if (isReno) {
        const extras = [];
        if (this.viewer.layerStates.solarPV) extras.push('PV / BIPV 8,67 kWp');
        if (this.viewer.layerStates.heatPump) extras.push('Pompa Ciepła 3D');
        sub.textContent = isDiff
          ? 'Projekt przebudowy · Tryb Diff (Wyburzenia / Nowe)'
          : extras.length
            ? `Projekt przebudowy · ZMIANY 1–14 + ${extras.join(' + ')}`
            : 'Projekt przebudowy · ZMIANY 1–14 + taras drewniany';
      } else if (era === '1955') {
        sub.textContent = 'Cyfrowy bliźniak · Projekt pierwotny 1955';
      } else {
        sub.textContent = 'Cyfrowy bliźniak · Stan obecny (1966/2026)';
      }
    }

    this.renovationModal?.syncControls();
  }

  syncSolarPVUI() {
    const pvOn = Boolean(this.viewer.layerStates.solarPV);
    const cb = document.querySelector('input[data-layer="solarPV"]');
    if (cb) cb.checked = pvOn;
    const headerPv = document.getElementById('btn-header-pv');
    const sidebarPv = document.getElementById('btn-sidebar-pv');
    headerPv?.classList.toggle('active', pvOn);
    sidebarPv?.classList.toggle('active', pvOn);
    if (sidebarPv) {
      sidebarPv.textContent = pvOn ? '☀️ PV / BIPV (8,7 kWp): WŁ.' : '☀️ Instalacja PV / BIPV (R5)';
    }
  }

  toggleSolarPVUI(flyIfEnabling = false) {
    const next = !this.viewer.layerStates.solarPV;
    if (next && this.viewer.eraMode !== 'renovation') {
      this.viewer._solarPVUserOverride = true;
      this.viewer.layerStates.solarPV = true;
      this.setEraModeUI('renovation');
      if (flyIfEnabling) {
        this.viewer.sectionManager.resetAll();
        this.viewer.cameraManager.setPreset('solar-pv');
      }
      return;
    }
    this.viewer.setSolarPVEnabled(next);
    this.syncRenovationUI();
    if (next && flyIfEnabling) {
      this.viewer.cameraManager.setPreset('solar-pv');
    }
  }

  bindHeatPumpControls() {
    this.renderHeatPumpButtons();

    document.getElementById('btn-header-hp')?.addEventListener('click', () => {
      this.toggleHeatPumpUI(true);
    });

    document.getElementById('btn-sidebar-hp')?.addEventListener('click', () => {
      this.toggleHeatPumpUI(true);
    });

    document.querySelectorAll('input[data-hp-overlay]').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        const key = e.target.getAttribute('data-hp-overlay');
        this.viewer.setHeatPumpOverlay(key, e.target.checked);
      });
    });

    this.viewer.callbacks.onHeatPumpChanged = () => {
      this.syncHeatPumpUI();
    };

    this.syncHeatPumpUI();
  }

  renderHeatPumpButtons() {
    const container = document.getElementById('hp-variant-buttons');
    if (!container) return;
    container.innerHTML = '';

    for (const v of HEAT_PUMP_VARIANTS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const vClass = v.verdict === 'PASS' ? 'verdict-pass' : v.verdict === 'WARN' ? 'verdict-warn' : 'verdict-fail';
      btn.className = `hp-var-btn ${vClass}${v.isWinner ? ' is-winner' : ''}`;
      btn.setAttribute('data-hp-variant', v.id);
      btn.setAttribute('title', `${v.title} — ${v.verdict} (${v.score}/100)`);
      btn.innerHTML = `<span>${v.shortLabel}</span><span class="hp-var-tag">${v.score.toFixed(0)} pkt</span>`;
      btn.addEventListener('click', () => {
        if (this.viewer.eraMode !== 'renovation') {
          this.viewer._heatPumpUserOverride = true;
          this.viewer.layerStates.heatPump = true;
          this.setEraModeUI('renovation');
          this.viewer.sectionManager.resetAll();
          const cutY = document.getElementById('slider-cut-y');
          const valY = document.getElementById('val-cut-y');
          if (cutY) cutY.value = '11.5';
          if (valY) valY.textContent = 'WYŁ.';
          this.selectLevel(WHOLE_BUILDING.key, false);
        } else if (!this.viewer.layerStates.heatPump) {
          this.viewer.setHeatPumpEnabled(true);
        }
        const selected = this.viewer.setHeatPumpVariant(v.id);
        this.syncHeatPumpUI();
        this.viewer.cameraManager.focusOnHeatPumpVariant(selected);
      });
      container.appendChild(btn);
    }
  }

  toggleHeatPumpUI(flyIfEnabling = false) {
    const next = !this.viewer.layerStates.heatPump;
    if (next) {
      const sec = document.getElementById('section-heat-pump');
      if (sec && sec.classList.contains('section-folded')) {
        sec.classList.remove('section-folded');
        const foldBtn = sec.querySelector('.btn-section-fold');
        if (foldBtn) foldBtn.textContent = '▾';
      }
      if (this.viewer.eraMode !== 'renovation') {
        this.viewer._heatPumpUserOverride = true;
        this.viewer.layerStates.heatPump = true;
        this.setEraModeUI('renovation');
      } else {
        this.viewer.setHeatPumpEnabled(true);
        this.syncRenovationUI();
      }
      if (flyIfEnabling) {
        this.viewer.sectionManager.resetAll();
        this.viewer.cameraManager.setPreset('heat-pump');
      }
      return;
    }
    this.viewer.setHeatPumpEnabled(false);
    this.syncRenovationUI();
  }

  syncHeatPumpUI() {
    const hpOn = Boolean(this.viewer.layerStates.heatPump);
    const cb = document.querySelector('input[data-layer="heatPump"]');
    if (cb) cb.checked = hpOn;
    document.getElementById('btn-header-hp')?.classList.toggle('active', hpOn);
    const sidebarHp = document.getElementById('btn-sidebar-hp');
    sidebarHp?.classList.toggle('active', hpOn);
    if (sidebarHp) {
      sidebarHp.textContent = hpOn ? '🌡️ Pompa Ciepła (3D): WŁ.' : '🌡️ Symulacja Pompy Ciepła (3D)';
    }

    const activeData = typeof this.viewer.getActiveHeatPumpData === 'function'
      ? this.viewer.getActiveHeatPumpData()
      : getHeatPumpVariant(null);

    document.querySelectorAll('button[data-hp-variant]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-hp-variant') === activeData.id);
    });

    document.querySelectorAll('input[data-hp-overlay]').forEach((ov) => {
      const key = ov.getAttribute('data-hp-overlay');
      if (this.viewer.heatPumpOverlays && key in this.viewer.heatPumpOverlays) {
        ov.checked = Boolean(this.viewer.heatPumpOverlays[key]);
      }
    });

    this.updateHeatPumpTelemetryUI(activeData);
  }

  updateHeatPumpTelemetryUI(v) {
    if (!v) return;
    const titleEl = document.getElementById('hp-tel-title');
    const verdictEl = document.getElementById('hp-tel-verdict');
    const pipeEl = document.getElementById('hp-tel-pipe');
    const capexEl = document.getElementById('hp-tel-capex');
    const nbEl = document.getElementById('hp-tel-noise-bound');
    const nwEl = document.getElementById('hp-tel-noise-win');
    const wtEl = document.getElementById('hp-tel-wt');
    const r290El = document.getElementById('hp-tel-r290');
    const passEl = document.getElementById('hp-tel-passage');
    const scoreEl = document.getElementById('hp-tel-score');
    const noteEl = document.getElementById('hp-tel-note');

    if (titleEl) titleEl.textContent = v.title;
    if (verdictEl) {
      verdictEl.textContent = v.isWinner ? 'PASS ★' : v.verdict;
      verdictEl.className = `hp-badge hp-badge-${v.verdict.toLowerCase()}`;
    }
    if (pipeEl) {
      pipeEl.textContent = `${v.pipe.totalLengthM.toFixed(1).replace('.', ',')} m / ${v.hydraulics.dpTotalKpa.toFixed(1).replace('.', ',')} kPa`;
    }
    if (capexEl) {
      const fmt = v.capexPln.toLocaleString('pl-PL');
      capexEl.textContent = `${fmt} zł`;
    }
    if (nbEl) {
      nbEl.textContent = `${v.acoustics.nightBoundaryDb.toFixed(1).replace('.', ',')} / ${v.acoustics.dayMaxBoundaryDb.toFixed(1).replace('.', ',')} dB`;
    }
    if (nwEl) {
      nwEl.textContent = `${v.acoustics.maxWinNightDb.toFixed(1).replace('.', ',')} / ${v.acoustics.maxWinDayDb.toFixed(1).replace('.', ',')} dB`;
    }
    if (wtEl) {
      wtEl.textContent = `${v.wt.verdict} (${v.wt.minNominalM.toFixed(2).replace('.', ',')} m)`;
    }
    if (r290El) {
      r290El.textContent = v.r290.verdict;
    }
    if (passEl) {
      passEl.textContent = `${v.circulation.northPassageM.toFixed(2).replace('.', ',')} m`;
    }
    if (scoreEl) {
      scoreEl.textContent = `${v.score.toFixed(1).replace('.', ',')} / 100 (#${v.rank})`;
    }
    if (noteEl) {
      noteEl.textContent = v.notePl;
    }
  }

  /**
   * Przełącza na wariant Przebudowa (opcjonalnie z trybem Diff), ustawia odpowiedni przekrój Y
   * i płynnie podlatuje kamerą w miejsce wskazanej zmiany Z1–Z14.
   */
  focusOnRenovationChange(ch, enableDiff = false) {
    if (enableDiff) {
      this.viewer.setRenovationDiff(true);
    } else if (this.viewer.eraMode !== 'renovation') {
      this.viewer.setEraMode('renovation');
    } else if (this.viewer.showRenovationDiff) {
      this.viewer.setRenovationDiff(false);
    }
    this.syncRenovationUI();

    const cutY = document.getElementById('slider-cut-y');
    const valY = document.getElementById('val-cut-y');

    if (typeof ch.clipY === 'number') {
      this.viewer.sectionManager.setClipY(ch.clipY);
      if (cutY) cutY.value = String(ch.clipY);
      if (valY) valY.textContent = `Y = +${ch.clipY.toFixed(2)} m`;
      this.selectLevel(ch.floorKey, false);
    } else {
      this.viewer.sectionManager.setClipY(12.5);
      if (cutY) cutY.value = '11.5';
      if (valY) valY.textContent = 'WYŁ.';
      this.selectLevel(WHOLE_BUILDING.key, false);
    }

    this.viewer.cameraManager.flyTo(ch.camPos, ch.lookAt, 0.9);
  }

  bindModeButtons() {
    const btnSingle = document.getElementById('btn-mode-single');
    const btnTwin = document.getElementById('btn-mode-twin');

    btnSingle?.addEventListener('click', () => this.setTwinModeUI(false));
    btnTwin?.addEventListener('click', () => this.setTwinModeUI(true));

    document.getElementById('btn-era-1955')?.addEventListener('click', () => this.setEraModeUI('1955'));
    document.getElementById('btn-era-1966')?.addEventListener('click', () => this.setEraModeUI('1966'));
    document.getElementById('btn-era-renovation')?.addEventListener('click', () => this.setEraModeUI('renovation'));

    document.getElementById('btn-header-existing')?.addEventListener('click', () => this.setEraModeUI('1966'));
    document.getElementById('btn-header-renovation')?.addEventListener('click', () => this.setEraModeUI('renovation'));

    document.getElementById('btn-header-diff')?.addEventListener('click', () => {
      this.setRenovationDiffUI(!this.viewer.showRenovationDiff);
    });
    document.getElementById('btn-header-pv')?.addEventListener('click', () => {
      this.toggleSolarPVUI(true);
    });
    document.getElementById('btn-sidebar-diff')?.addEventListener('click', () => {
      this.setRenovationDiffUI(!this.viewer.showRenovationDiff);
    });
    document.getElementById('btn-sidebar-pv')?.addEventListener('click', () => {
      this.toggleSolarPVUI(false);
    });
    document.getElementById('btn-sidebar-pins')?.addEventListener('click', () => {
      if (this.viewer.eraMode !== 'renovation') {
        this.setEraModeUI('renovation');
        this.setRenovationPinsUI(true);
      } else {
        this.setRenovationPinsUI(!this.viewer.showRenovationPins);
      }
    });

    document.getElementById('btn-diff-quick-compare')?.addEventListener('click', () => {
      const next = this.viewer.eraMode === 'renovation' ? '1966' : 'renovation';
      this.setEraModeUI(next);
    });
    document.getElementById('btn-diff-close')?.addEventListener('click', () => {
      this.setRenovationDiffUI(false);
    });

    // Układ salonu / jadalni (Wariant B vs Wariant A)
    document.getElementById('btn-layout-b')?.addEventListener('click', () => this.setSalonLayoutUI('B'));
    document.getElementById('btn-layout-a')?.addEventListener('click', () => this.setSalonLayoutUI('A'));

    // Jakość i wydajność renderu (Szybka / Optymalna / Ultra)
    const qualMap = {
      'btn-qual-perf': 'performance',
      'btn-qual-bal': 'balanced',
      'btn-qual-ultra': 'ultra',
    };
    Object.entries(qualMap).forEach(([btnId, preset]) => {
      document.getElementById(btnId)?.addEventListener('click', () => {
        Object.keys(qualMap).forEach((id) => {
          document.getElementById(id)?.classList.toggle('active', id === btnId);
        });
        this.viewer.setQualityPreset(preset);
      });
    });

    this.syncRenovationUI();
  }

  setSalonLayoutUI(layout) {
    const isB = layout !== 'A';
    document.getElementById('btn-layout-b')?.classList.toggle('active', isB);
    document.getElementById('btn-layout-a')?.classList.toggle('active', !isB);
    if (this.viewer.eraMode !== 'renovation') {
      this.viewer.salonLayout = isB ? 'B' : 'A';
      this.setEraModeUI('renovation');
    } else {
      this.viewer.setSalonLayout(isB ? 'B' : 'A');
    }
    this.renovationModal?.syncControls();
  }

  updateSunTelemetryUI(tel) {
    if (!tel) return;
    const sunSlider = document.getElementById('slider-sun-time');
    const sunVal = document.getElementById('val-sun-time');
    const anglesEl = document.getElementById('sun-angles');
    const zoneEl = document.getElementById('sun-zone');

    const hrs = Math.floor(tel.hour);
    const mins = Math.round((tel.hour - hrs) * 60);
    const adjHrs = mins === 60 ? hrs + 1 : hrs;
    const adjMins = mins === 60 ? 0 : mins;
    const timeStr = `${String(adjHrs).padStart(2, '0')}:${String(adjMins).padStart(2, '0')}`;
    if (sunVal) sunVal.textContent = timeStr;
    if (sunSlider && document.activeElement !== sunSlider) {
      sunSlider.value = String(tel.hour.toFixed(1));
    }

    const az = Math.round(tel.azDeg);
    const compass = az < 60 || az > 300 ? 'N' : az < 135 ? 'E' : az < 225 ? 'S' : 'W';
    if (anglesEl) {
      anglesEl.textContent = tel.isAboveHorizon
        ? `Wys. ${Math.round(tel.altDeg)}° · Azymut ${az}° (${compass})`
        : `Poniżej horyzontu (${Math.round(tel.altDeg)}°) · Noc`;
    }
    if (zoneEl) {
      zoneEl.textContent = tel.activeZone;
    }
  }

  bindSlidersAndCuts() {
    // 1. Exploded View
    const explodeSlider = document.getElementById('slider-explode');
    const explodeVal = document.getElementById('val-explode');

    const applyExplodePct = (pct) => {
      const val = Math.max(0, Math.min(100, parseFloat(pct)));
      if (explodeSlider) explodeSlider.value = String(val);
      if (explodeVal) explodeVal.textContent = `${Math.round(val)}%`;
      this.viewer.setExplodedFactor(val / 100);
    };

    explodeSlider?.addEventListener('input', (e) => {
      applyExplodePct(e.target.value);
    });

    document.querySelectorAll('button[data-explode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyExplodePct(btn.getAttribute('data-explode'));
      });
    });

    // 2. Przekroje dynamiczne
    const cutY = document.getElementById('slider-cut-y');
    const valY = document.getElementById('val-cut-y');
    const applyCutY = (vFloat, syncPicker = true) => {
      const v = parseFloat(vFloat);
      if (cutY) cutY.value = String(v);
      if (v >= 11.45) {
        this.viewer.sectionManager.setClipY(12.5);
        if (valY) valY.textContent = 'WYŁ.';
      } else {
        this.viewer.sectionManager.setClipY(v);
        if (valY) valY.textContent = `Y = +${v.toFixed(2)} m`;
      }

      if (syncPicker) {
        const detectedKey = levelKeyForClipY(v);
        if (detectedKey !== this.currentLevelKey) {
          this.currentLevelKey = detectedKey;
          document.querySelectorAll('#level-picker .level-btn').forEach((b) => {
            const isActive = b.getAttribute('data-level-key') === detectedKey;
            b.classList.toggle('active', isActive);
            b.setAttribute('aria-checked', isActive ? 'true' : 'false');
          });
          this.showLevelDetails(detectedKey);
        }
      }
    };

    cutY?.addEventListener('input', (e) => applyCutY(e.target.value, true));

    const cutX = document.getElementById('slider-cut-x');
    const valX = document.getElementById('val-cut-x');
    cutX?.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      if (v >= 6.45) {
        this.viewer.sectionManager.setClipX(12.0);
        if (valX) valX.textContent = 'WYŁ.';
      } else {
        this.viewer.sectionManager.setClipX(v);
        if (valX) valX.textContent = `X = ${v.toFixed(2)} m`;
      }
    });

    const cutZ = document.getElementById('slider-cut-z');
    const valZ = document.getElementById('val-cut-z');
    cutZ?.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      if (v <= -7.75) {
        this.viewer.sectionManager.setClipZ(-10.5);
        if (valZ) valZ.textContent = 'WYŁ.';
      } else {
        this.viewer.sectionManager.setClipZ(v);
        if (valZ) valZ.textContent = `Z = ${v.toFixed(2)} m`;
      }
    });

    const resetCutsBtn = document.getElementById('btn-reset-cuts');
    resetCutsBtn?.addEventListener('click', () => {
      this.viewer.sectionManager.resetAll();
      if (cutY) cutY.value = '11.5';
      if (cutX) cutX.value = '6.5';
      if (cutZ) cutZ.value = '-7.8';
      if (valY) valY.textContent = 'WYŁ.';
      if (valX) valX.textContent = 'WYŁ.';
      if (valZ) valZ.textContent = 'WYŁ.';
      this.selectLevel(WHOLE_BUILDING.key, false);
    });

    // 3. Heliodon / Symulator Słońca (52.23°N: godzina, pora roku, animacja, cień stropu w przekroju)
    const sunSlider = document.getElementById('slider-sun-time');
    sunSlider?.addEventListener('input', (e) => {
      const h = parseFloat(e.target.value);
      if (this.viewer.sunPlaying) {
        this.viewer.setSunPlaying(false);
        const playBtn = document.getElementById('btn-sun-play');
        if (playBtn) {
          playBtn.classList.remove('active');
          playBtn.textContent = '▶ Animuj dzień';
        }
      }
      const tel = this.viewer.setSunHour(h);
      this.updateSunTelemetryUI(tel);
    });

    document.querySelectorAll('button[data-sun-season]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const season = btn.getAttribute('data-sun-season');
        document.querySelectorAll('button[data-sun-season]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        const tel = this.viewer.setSunSeason(season);
        this.updateSunTelemetryUI(tel);
      });
    });

    const playSunBtn = document.getElementById('btn-sun-play');
    playSunBtn?.addEventListener('click', () => {
      const next = !this.viewer.sunPlaying;
      this.viewer.setSunPlaying(next);
      playSunBtn.classList.toggle('active', next);
      playSunBtn.textContent = next ? '⏸ Pauza słońca' : '▶ Animuj dzień';
    });

    const ceilShadowBtn = document.getElementById('btn-ceiling-shadow');
    ceilShadowBtn?.addEventListener('click', () => {
      const cur = this.viewer.sunEngine ? this.viewer.sunEngine.ceilingCastsShadowsInCut : true;
      const next = !cur;
      this.viewer.setCeilingShadowInCut(next);
      ceilShadowBtn.classList.toggle('active', next);
      ceilShadowBtn.textContent = next ? '🪟 Cień stropu' : '☀️ Otwarty dach';
    });

    if (this.viewer._lastSunTelemetry) {
      this.updateSunTelemetryUI(this.viewer._lastSunTelemetry);
    }
  }

  bindLayerCheckboxes() {
    const checkboxes = document.querySelectorAll('input[data-layer]');
    checkboxes.forEach((cb) => {
      cb.addEventListener('change', (e) => {
        const layerKey = e.target.getAttribute('data-layer');
        if (layerKey === 'solarPV') {
          this.viewer.setSolarPVEnabled(e.target.checked);
          this.syncRenovationUI();
        } else if (layerKey === 'heatPump') {
          this.viewer.setHeatPumpEnabled(e.target.checked);
          this.syncRenovationUI();
        } else {
          this.viewer.setLayerVisibility(layerKey, e.target.checked);
        }
      });
    });

    const xrayBtn = document.getElementById('btn-xray-klein');
    xrayBtn?.addEventListener('click', () => {
      const active = this.viewer.toggleXRayMode();
      xrayBtn.classList.toggle('active', active);
      xrayBtn.textContent = active ? '🔍 Rentgen: WŁ.' : '🔍 Rentgen konstrukcji';
    });
  }

  bindCameraPresets() {
    const camBtns = document.querySelectorAll('button[data-cam]');
    camBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        camBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');

        const camKey = btn.getAttribute('data-cam');
        this.syncWalkHudVisibility(false);

        if (camKey === 'section') {
          const cutZ = document.getElementById('slider-cut-z');
          const valZ = document.getElementById('val-cut-z');
          if (cutZ) cutZ.value = '-3.2';
          if (valZ) valZ.textContent = 'Z = -3.20 m';
          this.viewer.sectionManager.setClipZ(-3.2);
        } else if (camKey === 'solar-pv') {
          // Widok prezentacyjny instalacji PV/BIPV (Wariant R5): włącz Przebudowę + warstwę PV i wyłącz przekroje
          this.viewer._solarPVUserOverride = true;
          this.viewer.layerStates.solarPV = true;
          if (this.viewer.eraMode !== 'renovation') {
            this.setEraModeUI('renovation');
          } else {
            this.viewer.setSolarPVEnabled(true);
            this.syncRenovationUI();
          }
          this.viewer.sectionManager.resetAll();
          const cutY = document.getElementById('slider-cut-y');
          const valY = document.getElementById('val-cut-y');
          if (cutY) cutY.value = '11.5';
          if (valY) valY.textContent = 'WYŁ.';
          this.selectLevel(WHOLE_BUILDING.key, false);
        } else if (camKey === 'heat-pump') {
          // Widok symulacji 3D posadowienia pompy ciepła: włącz Przebudowę + warstwę PC, rozwiń sekcję i wyłącz przekroje
          const sec = document.getElementById('section-heat-pump');
          if (sec && sec.classList.contains('section-folded')) {
            sec.classList.remove('section-folded');
            const foldBtn = sec.querySelector('.btn-section-fold');
            if (foldBtn) foldBtn.textContent = '▾';
          }
          this.viewer._heatPumpUserOverride = true;
          this.viewer.layerStates.heatPump = true;
          if (this.viewer.eraMode !== 'renovation') {
            this.setEraModeUI('renovation');
          } else {
            this.viewer.setHeatPumpEnabled(true);
            this.syncRenovationUI();
          }
          this.viewer.sectionManager.resetAll();
          const cutY = document.getElementById('slider-cut-y');
          const valY = document.getElementById('val-cut-y');
          if (cutY) cutY.value = '11.5';
          if (valY) valY.textContent = 'WYŁ.';
          this.selectLevel(WHOLE_BUILDING.key, false);
        } else if (camKey && camKey.startsWith('interior-')) {
          // Architektoniczne ujęcie wnętrzarskie: przełącz na Przebudowę i WYŁĄCZ przekroje,
          // aby sufity i okna w 100% realistycznie rzuciły plamy światła słonecznego do środka!
          if (this.viewer.eraMode !== 'renovation') {
            this.setEraModeUI('renovation');
          }
          this.viewer.sectionManager.resetAll();
          const cutY = document.getElementById('slider-cut-y');
          const valY = document.getElementById('val-cut-y');
          if (cutY) cutY.value = '11.5';
          if (valY) valY.textContent = 'WYŁ.';
          this.selectLevel(WHOLE_BUILDING.key, false);
        }

        this.viewer.cameraManager.setPreset(camKey);
      });
    });
  }

  bindWalkControls() {
    const walkBtn = document.getElementById('btn-walk-mode');
    const autoHeaderBtn = document.getElementById('btn-autopilot-header');
    const perspBtn = document.getElementById('btn-walk-perspective');
    const crouchBtn = document.getElementById('btn-walk-crouch');
    const autoDoorsBtn = document.getElementById('btn-walk-autodoors');
    const audioBtn = document.getElementById('btn-walk-audio');
    const hudAutoBtn = document.getElementById('btn-hud-autopilot');
    const hudNoclipBtn = document.getElementById('btn-hud-noclip');
    const hudExitBtn = document.getElementById('btn-hud-exit-walk');

    walkBtn?.addEventListener('click', () => {
      const next = !this.viewer.cameraManager.walkMode;
      this.viewer.cameraManager.setWalkMode(next);
      this.syncWalkHudVisibility(next);
    });

    perspBtn?.addEventListener('click', () => {
      this.viewer.cameraManager.togglePerspective();
    });

    crouchBtn?.addEventListener('click', () => {
      this.viewer.cameraManager.toggleCrouch();
    });

    autoDoorsBtn?.addEventListener('click', () => {
      this.viewer.cameraManager.toggleAutoDoors();
    });

    audioBtn?.addEventListener('click', () => {
      this.viewer.cameraManager.toggleAudioMute();
    });

    autoHeaderBtn?.addEventListener('click', () => {
      this.viewer.cameraManager.toggleAutopilot();
    });

    hudAutoBtn?.addEventListener('click', () => {
      this.viewer.cameraManager.toggleAutopilot();
    });

    hudNoclipBtn?.addEventListener('click', () => {
      this.viewer.cameraManager.toggleNoclip();
    });

    hudExitBtn?.addEventListener('click', () => {
      this.viewer.cameraManager.setWalkMode(false);
      this.syncWalkHudVisibility(false);
    });
  }

  syncWalkHudVisibility(isWalking) {
    document.getElementById('btn-walk-mode')?.classList.toggle('active', Boolean(isWalking));
    document.getElementById('walk-hud')?.classList.toggle('hidden', !isWalking);
    document.getElementById('walk-crosshair')?.classList.toggle('hidden', !isWalking);
    if (!isWalking) {
      document.getElementById('walk-door-prompt')?.classList.add('hidden');
    }
  }

  bindMeasureTool() {
    const measureBtn = document.getElementById('btn-measure-tool');
    const measureCard = document.getElementById('measure-card');
    const clearBtn = document.getElementById('btn-clear-measure');

    measureBtn?.addEventListener('click', () => {
      const next = !this.viewer.measureMode;
      this.viewer.setMeasureMode(next);
      measureBtn.classList.toggle('active', next);
      measureCard?.classList.toggle('hidden', !next);
    });

    clearBtn?.addEventListener('click', () => {
      this.viewer.clearMeasurements();
    });
  }

  bindInspectorActions() {
    const teleportBtn = document.getElementById('btn-teleport-room');
    teleportBtn?.addEventListener('click', () => {
      if (this.viewer.selectedRoomId) {
        this.viewer.selectRoomById(this.viewer.selectedRoomId, true);
      }
    });
  }

  updateRoomInspector(room) {
    document.getElementById('insp-floor-badge').textContent = room.floorLabel;
    document.getElementById('insp-room-name').textContent = room.name;
    document.getElementById('insp-room-code').textContent = room.code;
    document.getElementById('insp-area-1966').textContent = `${room.area1966.toFixed(2).replace('.', ',')} m²`;
    document.getElementById('insp-area-2026').textContent = `${room.area2026.toFixed(2).replace('.', ',')} m²`;
    document.getElementById('insp-area-1955').textContent = `${room.area1955.toFixed(2).replace('.', ',')} m²`;
    document.getElementById('insp-dims').textContent = room.dimsClear;
    document.getElementById('insp-elev').textContent = `Y = ${room.elevationY >= 0 ? '+' : ''}${room.elevationY.toFixed(2).replace('.', ',')} m`;
    document.getElementById('insp-floor-mat').textContent = room.floorFinish;
    document.getElementById('insp-ceiling-mat').textContent = room.ceilingStruct;
    document.getElementById('insp-description').textContent = room.description;
  }

  // =========================================================================
  // MENU DROPDOWN & MOBILE NAVIGATION (SHEETS)
  // =========================================================================

  bindMoreMenu() {
    const moreBtn = document.getElementById('btn-more-menu');
    const moreMenu = document.getElementById('more-menu');
    if (!moreBtn || !moreMenu) return;

    const toggleMenu = (forceState) => {
      const isHidden = moreMenu.classList.contains('hidden');
      const show = typeof forceState === 'boolean' ? forceState : isHidden;
      moreMenu.classList.toggle('hidden', !show);
      moreBtn.setAttribute('aria-expanded', show ? 'true' : 'false');
    };

    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMenu();
    });

    document.addEventListener('click', (e) => {
      if (!moreMenu.contains(e.target) && e.target !== moreBtn) {
        toggleMenu(false);
      }
    });

    moreMenu.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        toggleMenu(false);
      });
    });
  }

  bindMobileNavigation() {
    const mobileButtons = document.querySelectorAll('#mobile-nav .mnav-btn');
    const sidebars = {
      left: document.getElementById('left-sidebar'),
      right: document.getElementById('right-sidebar'),
      bottom: document.getElementById('bottom-bar'),
    };

    const closeAllMobileSheets = () => {
      Object.values(sidebars).forEach((sb) => sb?.classList.remove('sheet-open'));
      mobileButtons.forEach((btn) => {
        btn.classList.remove('active');
        btn.setAttribute('aria-pressed', 'false');
      });
    };

    mobileButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const sheetKey = btn.getAttribute('data-sheet');
        const target = sidebars[sheetKey];
        if (!target) return;

        const isCurrentlyOpen = target.classList.contains('sheet-open');
        closeAllMobileSheets();

        if (!isCurrentlyOpen) {
          target.classList.add('sheet-open');
          target.classList.remove('collapsed');
          btn.classList.add('active');
          btn.setAttribute('aria-pressed', 'true');
        }
      });
    });

    // Przyciski zamykania w nagłówkach paneli
    document.getElementById('btn-collapse-left')?.addEventListener('click', () => {
      if (window.innerWidth <= 768) closeAllMobileSheets();
    });
    document.getElementById('btn-collapse-right')?.addEventListener('click', () => {
      if (window.innerWidth <= 768) closeAllMobileSheets();
    });
    document.getElementById('btn-collapse-bottom')?.addEventListener('click', () => {
      if (window.innerWidth <= 768) closeAllMobileSheets();
    });
  }
}
