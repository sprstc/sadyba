/**
 * ============================================================================
 * src/ui/RenovationModal.js
 * Interaktywny Modal „Projekt Przebudowy” (<dialog>):
 * - Szybki przełącznik stanu: Stan obecny (1966/2026) ↔ Projekt przebudowy,
 * - Tryb Diff (wyburzenia na czerwono / nowe elementy na zielono),
 * - Suwak obniżenia posadzki piwnicy ZMIANA 1 (30–50 cm, domyślnie -40 cm),
 * - Przełącznik pinów 3D (Z1–Z14),
 * - Filtrowany katalog wszystkich zmian (ZMIANA 1 – ZMIANA 14) z przyciskiem „Pokaż w 3D”.
 * ============================================================================
 */

import {
  RENOVATION_CHANGES,
  RENOVATION_CATEGORIES,
} from '../data/renovationSpec.js';

const FLOOR_GROUPS = [
  { key: 'all', label: 'Wszystkie (16)' },
  { key: 'basement', label: 'Podziemie (-1)' },
  { key: 'groundFloor', label: 'Parter (0)' },
  { key: 'firstFloor', label: 'I Piętro (+1)' },
  { key: 'atticWalls', label: 'Poddasze (+2)' },
];

export class RenovationModal {
  constructor(viewer, uiManager) {
    this.viewer = viewer;
    this.ui = uiManager;
    this.dialog = document.getElementById('renovation-modal');
    this.contentEl = document.getElementById('renovation-modal-content');
    this.openBtn = document.getElementById('btn-open-renovation');
    this.closeBtn = document.getElementById('btn-close-renovation');

    this.activeFloorFilter = 'all';

    this.render();
    this.bindEvents();
  }

  open(focusChangeId = null) {
    if (!this.dialog) return;
    this.syncControls();
    if (!this.dialog.open) {
      this.dialog.showModal();
    }
    if (focusChangeId) {
      const card = this.contentEl?.querySelector(`[data-change-card="${focusChangeId}"]`);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('highlight-pulse');
        setTimeout(() => card.classList.remove('highlight-pulse'), 1400);
      }
    }
  }

  close() {
    if (this.dialog && this.dialog.open) {
      this.dialog.close();
    }
  }

  bindEvents() {
    this.openBtn?.addEventListener('click', () => this.open());
    this.closeBtn?.addEventListener('click', () => this.close());

    this.dialog?.addEventListener('click', (e) => {
      const rect = this.dialog.getBoundingClientRect();
      const inDialog =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (!inDialog) this.close();
    });
  }

  render() {
    if (!this.contentEl) return;

    const dropCm = Math.round((this.viewer.basementDropM ?? 0.40) * 100);

    this.contentEl.innerHTML = `
      <div class="reno-toolbar">
        <div class="reno-control-card">
          <span class="reno-control-label">Aktywny wariant 3D</span>
          <div class="segmented-control" role="group" aria-label="Przełącz stan modelu">
            <button type="button" class="seg-btn" id="modal-state-existing">Stan obecny (2026)</button>
            <button type="button" class="seg-btn" id="modal-state-renovation">Projekt przebudowy</button>
          </div>
        </div>

        <div class="reno-control-card">
          <span class="reno-control-label">Narzędzia porównawcze</span>
          <div class="reno-toggles-row">
            <button type="button" class="btn-mini reno-toggle-btn" id="modal-toggle-diff" title="Wyburzenia na czerwono, nowe elementy na zielono">
              🔴🟢 Tryb Diff
            </button>
            <button type="button" class="btn-mini reno-toggle-btn" id="modal-toggle-pins" title="Pokaż znaczniki Z1–Z14 w 3D">
              📍 Piny Z1–Z14
            </button>
          </div>
        </div>

        <div class="reno-control-card">
          <div class="cut-label-row">
            <span class="reno-control-label">ZMIANA 1 · Obniżenie piwnicy</span>
            <span id="modal-val-drop" class="mono-badge">-${dropCm} cm</span>
          </div>
          <input id="modal-slider-drop" type="range" min="30" max="50" step="5" value="${dropCm}" class="arch-slider" aria-label="Obniżenie posadzki piwnicy w cm" />
        </div>

        <div class="reno-control-card">
          <span class="reno-control-label">Układ Parteru: Salon / Jadalnia</span>
          <div class="segmented-control" role="group" aria-label="Układ salonu i jadalni">
            <button type="button" class="seg-btn" id="modal-layout-b">B: Wypoczynek HS</button>
            <button type="button" class="seg-btn" id="modal-layout-a">A: Stół przy HS</button>
          </div>
        </div>
      </div>

      <div class="reno-notice">
        <div class="reno-notice-item">
          <span class="reno-dot dot-green"></span>
          <span><strong>Drewniany taras ogrodowy</strong> za drzwiami HS 432×240 (poziom +1,60 m, zejście schodami do ogrodu).</span>
        </div>
        <div class="reno-notice-item">
          <span class="reno-dot dot-gold"></span>
          <span><strong>Ochrona konserwatorska:</strong> okna frontowe od ulicy (elewacja wschodnia) zachowane w oryginalnym formacie bez zmian.</span>
        </div>
        <div class="reno-notice-item">
          <span class="reno-dot dot-red"></span>
          <span><strong>Tryb Diff:</strong> elementy wyburzane podświetlone na czerwono, nowe elementy konstrukcyjne i ścianki na zielono.</span>
        </div>
      </div>

      <div class="reno-filter-bar" role="tablist" aria-label="Filtr kondygnacji">
        ${FLOOR_GROUPS.map(
          (fg) => `
          <button type="button" class="reno-filter-btn ${this.activeFloorFilter === fg.key ? 'active' : ''}" data-floor-filter="${fg.key}">
            ${fg.label}
          </button>
        `
        ).join('')}
      </div>

      <div id="reno-changes-grid" class="reno-changes-grid"></div>
    `;

    this.bindInnerControls();
    this.renderCards();
    this.syncControls();
  }

  bindInnerControls() {
    this.contentEl.querySelector('#modal-state-existing')?.addEventListener('click', () => {
      this.ui.setEraModeUI('1966');
      this.syncControls();
    });

    this.contentEl.querySelector('#modal-state-renovation')?.addEventListener('click', () => {
      this.ui.setEraModeUI('renovation');
      this.syncControls();
    });

    this.contentEl.querySelector('#modal-toggle-diff')?.addEventListener('click', () => {
      this.ui.setRenovationDiffUI(!this.viewer.showRenovationDiff);
      this.syncControls();
    });

    this.contentEl.querySelector('#modal-toggle-pins')?.addEventListener('click', () => {
      this.ui.setRenovationPinsUI(!this.viewer.showRenovationPins);
      this.syncControls();
    });

    this.contentEl.querySelector('#modal-layout-b')?.addEventListener('click', () => {
      this.ui.setSalonLayoutUI('B');
      this.syncControls();
    });
    this.contentEl.querySelector('#modal-layout-a')?.addEventListener('click', () => {
      this.ui.setSalonLayoutUI('A');
      this.syncControls();
    });

    const dropSlider = this.contentEl.querySelector('#modal-slider-drop');
    const dropVal = this.contentEl.querySelector('#modal-val-drop');
    dropSlider?.addEventListener('input', (e) => {
      const cm = parseInt(e.target.value, 10);
      if (dropVal) dropVal.textContent = `-${cm} cm`;
      this.viewer.setBasementDrop(cm / 100);
    });

    this.contentEl.querySelectorAll('[data-floor-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeFloorFilter = btn.getAttribute('data-floor-filter');
        this.contentEl.querySelectorAll('[data-floor-filter]').forEach((b) => {
          b.classList.toggle('active', b.getAttribute('data-floor-filter') === this.activeFloorFilter);
        });
        this.renderCards();
      });
    });
  }

  renderCards() {
    const grid = this.contentEl?.querySelector('#reno-changes-grid');
    if (!grid) return;

    const list =
      this.activeFloorFilter === 'all'
        ? RENOVATION_CHANGES
        : RENOVATION_CHANGES.filter((c) => c.floorKey === this.activeFloorFilter);

    grid.innerHTML = list
      .map((ch) => {
        const cat = RENOVATION_CATEGORIES[ch.category] || { label: ch.category, color: '#d4af37' };
        return `
        <article class="reno-card" data-change-card="${ch.id}">
          <div class="reno-card-top">
            <span class="reno-code-badge">${ch.label}</span>
            <span class="reno-floor-tag">${ch.floorLabel}</span>
            <span class="reno-cat-tag" style="--cat-color:${cat.color}">${cat.label}</span>
          </div>
          <h4 class="reno-card-title">${ch.title}</h4>
          <p class="reno-card-desc">${ch.description}</p>
          ${ch.note ? `<div class="reno-card-note">ℹ️ ${ch.note}</div>` : ''}
          <div class="reno-card-actions">
            <button type="button" class="btn-mini reno-go-btn" data-fly-change="${ch.id}">🎯 Pokaż w 3D</button>
            <button type="button" class="btn-mini reno-diff-btn" data-fly-diff="${ch.id}">🔴🟢 Porównaj Diff</button>
          </div>
        </article>
      `;
      })
      .join('');

    grid.querySelectorAll('[data-fly-change]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-fly-change');
        this.focusChangeAndClose(id, false);
      });
    });

    grid.querySelectorAll('[data-fly-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-fly-diff');
        this.focusChangeAndClose(id, true);
      });
    });
  }

  focusChangeAndClose(changeId, enableDiff) {
    const ch = RENOVATION_CHANGES.find((c) => c.id === changeId);
    if (!ch) return;

    this.close();
    this.ui.focusOnRenovationChange(ch, enableDiff);
  }

  syncControls() {
    if (!this.contentEl) return;
    const isReno = this.viewer.eraMode === 'renovation';
    this.contentEl.querySelector('#modal-state-existing')?.classList.toggle('active', !isReno);
    this.contentEl.querySelector('#modal-state-renovation')?.classList.toggle('active', isReno);

    const diffBtn = this.contentEl.querySelector('#modal-toggle-diff');
    if (diffBtn) {
      diffBtn.classList.toggle('active', Boolean(this.viewer.showRenovationDiff));
      diffBtn.textContent = this.viewer.showRenovationDiff ? '🔴🟢 Diff: WŁ.' : '🔴🟢 Tryb Diff';
    }

    const pinsBtn = this.contentEl.querySelector('#modal-toggle-pins');
    if (pinsBtn) {
      pinsBtn.classList.toggle('active', Boolean(this.viewer.showRenovationPins));
      pinsBtn.textContent = this.viewer.showRenovationPins ? '📍 Piny: WŁ.' : '📍 Piny Z1–Z14';
    }

    const isB = (this.viewer.salonLayout || 'B') === 'B';
    this.contentEl.querySelector('#modal-layout-b')?.classList.toggle('active', isB);
    this.contentEl.querySelector('#modal-layout-a')?.classList.toggle('active', !isB);
  }
}
