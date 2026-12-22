// =========================================================
// Telugu Connect - Discovery Filter Modal Component
// =========================================================

import { TELUGU_CITIES } from "../utils/constants.js";
import { escapeHtml } from "../utils/helpers.js";

const STORAGE_KEY = 'tc_discover_filters';

export class FilterModal {
  constructor({ onApply }) {
    this.onApply = onApply;
    this.modal = document.getElementById('filter-modal');
    this.genderSelect = document.getElementById('filter-gender');
    this.citySelect = document.getElementById('filter-city');
    this.minAgeInput = document.getElementById('filter-min-age');
    this.maxAgeInput = document.getElementById('filter-max-age');
    this.applyBtn = document.getElementById('filter-apply-btn');
    this.resetBtn = document.getElementById('filter-reset-btn');
    this.closeBtn = document.getElementById('filter-close-btn');

    this.filters = this.loadSavedFilters();
    this.populateCities();
    this.bindEvents();
  }

  loadSavedFilters() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          gender: parsed.gender || 'auto',
          city: parsed.city || 'All',
          minAge: Number(parsed.minAge) || 18,
          maxAge: Number(parsed.maxAge) || 60
        };
      }
    } catch (e) {}
    return { gender: 'auto', city: 'All', minAge: 18, maxAge: 60 };
  }

  saveFilters(filters) {
    this.filters = filters;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filters));
    } catch (e) {}
  }

  getFilters() {
    return { ...this.filters };
  }

  hasActiveFilters() {
    return (
      this.filters.gender !== 'auto' ||
      this.filters.city !== 'All' ||
      this.filters.minAge !== 18 ||
      this.filters.maxAge !== 60
    );
  }

  populateCities() {
    if (!this.citySelect) return;
    const options = [
      `<option value="All">All Cities (Everywhere)</option>`,
      ...TELUGU_CITIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
    ];
    this.citySelect.innerHTML = options.join('');
  }

  bindEvents() {
    if (this.closeBtn) {
      this.closeBtn.onclick = () => this.close();
    }
    if (this.modal) {
      this.modal.onclick = (e) => {
        if (e.target === this.modal) this.close();
      };
    }
    if (this.resetBtn) {
      this.resetBtn.onclick = () => {
        const defaults = { gender: 'auto', city: 'All', minAge: 18, maxAge: 60 };
        this.saveFilters(defaults);
        this.syncUI();
        this.close();
        if (this.onApply) this.onApply(this.getFilters());
      };
    }
    if (this.applyBtn) {
      this.applyBtn.onclick = () => {
        let minAge = Math.max(18, Number(this.minAgeInput?.value) || 18);
        let maxAge = Math.min(99, Number(this.maxAgeInput?.value) || 60);
        if (minAge > maxAge) [minAge, maxAge] = [maxAge, minAge];

        const next = {
          gender: this.genderSelect?.value || 'auto',
          city: this.citySelect?.value || 'All',
          minAge,
          maxAge
        };
        this.saveFilters(next);
        this.close();
        if (this.onApply) this.onApply(this.getFilters());
      };
    }
  }

  syncUI() {
    if (this.genderSelect) this.genderSelect.value = this.filters.gender;
    if (this.citySelect) this.citySelect.value = this.filters.city;
    if (this.minAgeInput) this.minAgeInput.value = this.filters.minAge;
    if (this.maxAgeInput) this.maxAgeInput.value = this.filters.maxAge;
  }

  open() {
    this.syncUI();
    if (this.modal) this.modal.style.display = 'flex';
  }

  close() {
    if (this.modal) this.modal.style.display = 'none';
  }
}
