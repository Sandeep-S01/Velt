(function () {
  const currentScriptEl = document.currentScript;

  class SmartSearchWidget {
    constructor(storeId, apiBase, widgetToken, options = {}) {
      this.storeId = String(storeId ?? '');
      this.apiBase = String(apiBase ?? '').replace(/\/+$/, '');
      this.widgetToken = String(widgetToken ?? '');
      this.nonce = options.nonce || (currentScriptEl && currentScriptEl.nonce) || '';
      this.config = {
        theme: 'light',
        primary_color: '#4F46E5',
        position: 'bottom-right',
        border_radius: 'md',
        placeholder_text: 'Search for products...',
        show_filters: false,
        show_price: true,
        show_rating: false,
        enable_autocomplete: true
      };
      this.isOpen = false;
      this.currentQueryEventToken = null;
      this.debounceTimeout = null;
      this.autocompleteController = null;
      this.searchController = null;

      this.init();
    }

    async init() {
      try {
        await this.loadConfig();
        this.injectStyles();
        this.renderElements();
        this.bindEvents();
      } catch (err) {
        console.error('SmartSearch Widget: Initialization failed', err);
      }
    }

    async loadConfig() {
      const resp = await fetch(`${this.apiBase}/widget/config/${encodeURIComponent(this.storeId)}`, {
        headers: { 'X-Widget-Token': this.widgetToken }
      });
      if (resp.ok) {
        const remoteConfig = await resp.json();
        this.config = { ...this.config, ...remoteConfig };
        this.normalizeConfig();
      }
    }

    normalizeConfig() {
      if (!/^#[0-9a-f]{6}$/i.test(this.config.primary_color)) this.config.primary_color = '#4F46E5';
      if (!['light', 'dark'].includes(this.config.theme)) this.config.theme = 'light';
      if (!['bottom-left', 'bottom-right'].includes(this.config.position)) this.config.position = 'bottom-right';
      if (!['sm', 'md', 'lg'].includes(this.config.border_radius)) this.config.border_radius = 'md';
      this.config.placeholder_text = String(this.config.placeholder_text || 'Search for products...').slice(0, 100);
    }

    escapeHtml(value) {
      return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    safeUrl(value) {
      if (typeof value !== 'string' || !value.trim()) {
        return '#';
      }
      try {
        const url = new URL(value.trim(), window.location.href);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : '#';
      } catch {
        return '#';
      }
    }

    injectStyles() {
      const css = `
        /* SmartSearch Floating Action Button */
        #ss-widget-fab {
          position: fixed;
          bottom: 24px;
          width: 52px;
          height: 52px;
          padding: 0;
          border: none;
          border-radius: 50%;
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.16);
          z-index: 99999;
          transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s;
        }
        #ss-widget-fab:hover {
          transform: scale(1.05);
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.24);
        }
        #ss-widget-fab:focus-visible,
        .ss-close-btn:focus-visible,
        .ss-suggestion-item:focus-visible {
          outline: 3px solid ${this.config.primary_color};
          outline-offset: 2px;
        }
        #ss-widget-fab svg {
          width: 22px;
          height: 22px;
          fill: none;
          stroke: currentColor;
          stroke-width: 2.5;
        }

        /* SmartSearch Search Modal Overlay */
        #ss-search-overlay {
          position: fixed;
          inset: 0;
          background: rgba(17, 24, 37, 0.6);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          z-index: 999999;
          display: flex;
          align-items: flex-start;
          justify-content: center;
          padding: 60px 24px 24px 24px;
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.25s ease-out;
        }
        #ss-search-overlay.ss-open {
          opacity: 1;
          pointer-events: auto;
        }

        /* Modal Container */
        .ss-modal {
          background: ${this.config.theme === 'dark' ? '#111827' : '#FFFFFF'};
          color: ${this.config.theme === 'dark' ? '#F9FAFB' : '#111827'};
          width: 100%;
          max-width: 600px;
          border-radius: ${this.config.border_radius === 'sm' ? '8px' : this.config.border_radius === 'lg' ? '24px' : '16px'};
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.15), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
          border: 1px solid ${this.config.theme === 'dark' ? '#374151' : '#E5E7EB'};
          overflow: hidden;
          transform: translateY(-20px);
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }
        #ss-search-overlay.ss-open .ss-modal {
          transform: translateY(0);
        }

        /* Modal Header (Search Input Zone) */
        .ss-header {
          display: flex;
          align-items: center;
          padding: 16px;
          border-bottom: 1px solid ${this.config.theme === 'dark' ? '#374151' : '#F3F4F6'};
          gap: 12px;
        }
        .ss-search-icon {
          color: #9CA3AF;
          width: 20px;
          height: 20px;
          stroke: currentColor;
          stroke-width: 2.5;
          fill: none;
        }
        .ss-input {
          flex: 1;
          border: none;
          background: transparent;
          font-family: system-ui, -apple-system, sans-serif;
          font-size: 16px;
          color: inherit;
          outline: none;
          padding: 4px 0;
        }
        .ss-input::placeholder {
          color: #9CA3AF;
        }
        .ss-close-btn {
          background: transparent;
          border: none;
          color: #9CA3AF;
          cursor: pointer;
          padding: 6px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: background 0.15s, color 0.15s;
        }
        .ss-close-btn:hover {
          background: ${this.config.theme === 'dark' ? '#1F2937' : '#F3F4F6'};
          color: ${this.config.primary_color};
        }
        .ss-close-btn svg {
          width: 18px;
          height: 18px;
          stroke: currentColor;
          stroke-width: 2.5;
          fill: none;
        }

        /* Suggestions Drop Panel */
        .ss-autocomplete-panel {
          border-bottom: 1px solid ${this.config.theme === 'dark' ? '#374151' : '#F3F4F6'};
          background: ${this.config.theme === 'dark' ? '#1F2937' : '#FAFBFB'};
          max-height: 200px;
          overflow-y: auto;
          display: none;
        }
        .ss-autocomplete-panel.ss-active {
          display: block;
        }
        .ss-suggestion-item {
          width: 100%;
          border: none;
          background: transparent;
          text-align: left;
          font-family: system-ui, -apple-system, sans-serif;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 16px;
          cursor: pointer;
          font-size: 13px;
          font-weight: 500;
          color: ${this.config.theme === 'dark' ? '#D1D5DB' : '#4B5563'};
          transition: background 0.15s;
        }
        .ss-suggestion-item:hover {
          background: ${this.config.theme === 'dark' ? '#374151' : '#F3F4F6'};
        }
        .ss-suggestion-item span.ss-bulb {
          color: ${this.config.primary_color};
          display: inline-flex;
          flex: 0 0 auto;
        }
        .ss-suggestion-item span.ss-bulb svg {
          width: 16px;
          height: 16px;
          stroke: currentColor;
        }

        /* Results Catalog Container */
        .ss-results-area {
          max-height: 400px;
          overflow-y: auto;
          padding: 8px 0;
        }
        .ss-results-empty {
          padding: 40px 24px;
          text-align: center;
          color: #4B5563;
          font-size: 14px;
        }
        .ss-results-empty-icon {
          width: 28px;
          height: 28px;
          margin: 0 auto 10px;
          color: ${this.config.primary_color};
        }
        .ss-card {
          display: flex;
          padding: 16px;
          gap: 16px;
          cursor: pointer;
          border-bottom: 1px solid ${this.config.theme === 'dark' ? '#1F2937' : '#F9FAFB'};
          transition: background 0.15s;
          text-decoration: none;
          color: inherit;
        }
        .ss-card:hover {
          background: ${this.config.theme === 'dark' ? '#1F2937' : '#F9FAFB'};
        }
        .ss-card-img {
          width: 80px;
          height: 80px;
          border-radius: 8px;
          object-fit: cover;
          border: 1px solid ${this.config.theme === 'dark' ? '#374151' : '#E5E7EB'};
          background: ${this.config.theme === 'dark' ? '#374151' : '#F3F4F6'};
        }
        .ss-card-fallback-img {
          width: 80px;
          height: 80px;
          border-radius: 8px;
          background: ${this.config.theme === 'dark' ? '#1F2937' : '#F3F4F6'};
          border: 1px dashed ${this.config.theme === 'dark' ? '#374151' : '#D1D5DB'};
          display: flex;
          align-items: center;
          justify-content: center;
          color: ${this.config.theme === 'dark' ? '#CBD5E1' : '#64748B'};
        }
        .ss-card-fallback-img svg {
          width: 26px;
          height: 26px;
        }
        .ss-card-details {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .ss-card-title {
          font-weight: 700;
          font-size: 15px;
          line-height: 1.35;
          margin: 0;
        }
        .ss-card-price {
          font-weight: 700;
          font-size: 14px;
          color: ${this.config.primary_color};
        }
        .ss-card-desc {
          font-size: 12px;
          color: #9CA3AF;
          line-height: 1.45;
          margin: 2px 0 0 0;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .ss-card-match {
          align-self: flex-start;
          display: inline-flex;
          font-size: 9px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          padding: 2px 6px;
          border-radius: 4px;
          margin-top: 4px;
          background: ${this.config.primary_color}12;
          color: ${this.config.primary_color};
          border: 1px solid ${this.config.primary_color}25;
        }

        /* Loading Spinner */
        .ss-loader {
          display: none;
          align-items: center;
          justify-content: center;
          padding: 40px;
        }
        .ss-loader.ss-active {
          display: flex;
        }
        .ss-spinner {
          width: 28px;
          height: 28px;
          border: 3px solid ${this.config.theme === 'dark' ? 'rgba(255, 255, 255, 0.2)' : 'rgba(15, 23, 42, 0.12)'};
          border-radius: 50%;
          border-top: 3px solid ${this.config.primary_color};
          animation: ss-spin 0.8s linear infinite;
        }
        @keyframes ss-spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `;

      const existingStyle = document.getElementById('ss-widget-styles');
      const styleSheet = existingStyle || document.createElement('style');
      styleSheet.id = 'ss-widget-styles';
      styleSheet.type = 'text/css';
      if (this.nonce) {
        styleSheet.setAttribute('nonce', this.nonce);
      }
      styleSheet.textContent = css;
      if (!existingStyle) {
        document.head.appendChild(styleSheet);
      }
    }

    renderElements() {
      // 1. Create Floating Button
      const fab = document.createElement('button');
      fab.id = 'ss-widget-fab';
      fab.type = 'button';
      fab.setAttribute('aria-label', 'Open product search');
      fab.setAttribute('aria-controls', 'ss-search-overlay');
      fab.setAttribute('aria-expanded', 'false');
      fab.style.backgroundColor = this.config.primary_color;
      
      // Position config
      if (this.config.position === 'bottom-left') {
        fab.style.left = '24px';
      } else {
        fab.style.right = '24px';
      }

      fab.innerHTML = `
        <svg viewBox="0 0 24 24">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
      `;
      document.body.appendChild(fab);

      // 2. Create Search Overlay Modal
      const overlay = document.createElement('div');
      overlay.id = 'ss-search-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', 'Product search');
      overlay.setAttribute('aria-hidden', 'true');
      overlay.innerHTML = `
        <div class="ss-modal">
          <div class="ss-header">
            <svg class="ss-search-icon" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input type="search" class="ss-input" autocomplete="off" aria-label="Search products" />
            <button type="button" class="ss-close-btn" aria-label="Close product search">
              <svg viewBox="0 0 24 24">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
          <div class="ss-autocomplete-panel"></div>
          <div class="ss-loader">
            <div class="ss-spinner"></div>
          </div>
          <div class="ss-results-area">
            <div class="ss-results-empty">Type something to search by meaning...</div>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      // Save Element References
      this.fabEl = fab;
      this.overlayEl = overlay;
      this.inputEl = overlay.querySelector('.ss-input');
      this.inputEl.placeholder = this.config.placeholder_text;
      this.closeBtnEl = overlay.querySelector('.ss-close-btn');
      this.autocompleteEl = overlay.querySelector('.ss-autocomplete-panel');
      this.loaderEl = overlay.querySelector('.ss-loader');
      this.resultsEl = overlay.querySelector('.ss-results-area');
    }

    bindEvents() {
      // Toggle Modal
      this.fabEl.addEventListener('click', () => this.openSearch());
      this.closeBtnEl.addEventListener('click', () => this.closeSearch());
      
      // Close on backdrop click
      this.overlayEl.addEventListener('click', (e) => {
        if (e.target === this.overlayEl) {
          this.closeSearch();
        }
      });

      this.overlayEl.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab' || !this.isOpen) return;
        const focusable = Array.from(
          this.overlayEl.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href]')
        ).filter((element) => element.offsetParent !== null);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      });

      // Hotkey (Cmd+K or Ctrl+K)
      window.addEventListener('keydown', (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
          e.preventDefault();
          if (this.isOpen) this.closeSearch();
          else this.openSearch();
        }
        if (e.key === 'Escape' && this.isOpen) {
          this.closeSearch();
        }
      });

      // Typing debounced autocomplete suggestions / search trigger
      this.inputEl.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        this.handleQueryChange(query);
      });

      this.inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const query = e.target.value.trim();
          this.executeSearch(query);
        }
      });
    }

    openSearch() {
      this.isOpen = true;
      this.overlayEl.classList.add('ss-open');
      this.overlayEl.setAttribute('aria-hidden', 'false');
      this.fabEl.setAttribute('aria-expanded', 'true');
      setTimeout(() => this.inputEl.focus(), 50);
    }

    closeSearch() {
      this.isOpen = false;
      this.overlayEl.classList.remove('ss-open');
      this.overlayEl.setAttribute('aria-hidden', 'true');
      this.fabEl.setAttribute('aria-expanded', 'false');
      this.inputEl.value = '';
      this.resultsEl.innerHTML = '<div class="ss-results-empty">Type something to search by meaning...</div>';
      this.autocompleteEl.classList.remove('ss-active');
      this.autocompleteEl.innerHTML = '';
      this.currentQueryEventToken = null;
      this.fabEl.focus();
    }

    handleQueryChange(query) {
      if (this.debounceTimeout) {
        clearTimeout(this.debounceTimeout);
      }

      if (!query) {
        this.autocompleteEl.classList.remove('ss-active');
        this.autocompleteEl.innerHTML = '';
        return;
      }

      if (!this.config.enable_autocomplete) return;

      this.debounceTimeout = setTimeout(async () => {
        if (this.autocompleteController) this.autocompleteController.abort();
        const controller = new AbortController();
        this.autocompleteController = controller;
        try {
          const resp = await fetch(
            `${this.apiBase}/widget/autocomplete?store_id=${encodeURIComponent(this.storeId)}&query=${encodeURIComponent(query)}`,
            { headers: { 'X-Widget-Token': this.widgetToken }, signal: controller.signal }
          );
          if (resp.ok) {
            const data = await resp.json();
            this.renderSuggestions(data.suggestions, query);
          }
        } catch (err) {
          if (err.name === 'AbortError') return;
          console.error('Autocomplete request failed', err);
        }
      }, 150);
    }

    renderSuggestions(suggestions) {
      if (!suggestions || suggestions.length === 0) {
        this.autocompleteEl.classList.remove('ss-active');
        this.autocompleteEl.innerHTML = '';
        return;
      }

      this.autocompleteEl.innerHTML = suggestions
        .map(
          (s) => `
            <button type="button" class="ss-suggestion-item" data-value="${this.escapeHtml(s)}">
              <span class="ss-bulb" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="m12 3-1.1 3.1a2 2 0 0 1-1.2 1.2L6.6 8.4l3.1 1.1a2 2 0 0 1 1.2 1.2L12 13.8l1.1-3.1a2 2 0 0 1 1.2-1.2l3.1-1.1-3.1-1.1a2 2 0 0 1-1.2-1.2L12 3Z"/>
                  <path d="m19 15-.6 1.6a1 1 0 0 1-.6.6l-1.6.6 1.6.6a1 1 0 0 1 .6.6l.6 1.6.6-1.6a1 1 0 0 1 .6-.6l1.6-.6-1.6-.6a1 1 0 0 1-.6-.6L19 15Z"/>
                </svg>
              </span>
              <span>${this.escapeHtml(s)}</span>
            </button>
          `
        )
        .join('');
      
      this.autocompleteEl.classList.add('ss-active');

      // Add click listeners to items
      this.autocompleteEl.querySelectorAll('.ss-suggestion-item').forEach((item) => {
        item.addEventListener('click', () => {
          const val = item.getAttribute('data-value');
          this.inputEl.value = val;
          this.autocompleteEl.classList.remove('ss-active');
          this.executeSearch(val);
        });
      });
    }

    async executeSearch(query) {
      if (!query) return;

      if (this.searchController) this.searchController.abort();
      const controller = new AbortController();
      this.searchController = controller;

      this.autocompleteEl.classList.remove('ss-active');
      this.loaderEl.classList.add('ss-active');
      this.resultsEl.innerHTML = '';
      this.currentQueryEventToken = null;

      try {
        const response = await fetch(`${this.apiBase}/widget/search`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Widget-Token': this.widgetToken
          },
          body: JSON.stringify({
            store_id: this.storeId,
            query: query,
            limit: 5
          }),
          signal: controller.signal
        });

        if (!response.ok) throw new Error(`Search request failed with status ${response.status}`);

        // Extract query log ID from CORS response headers for click conversion attribution
        this.currentQueryEventToken = response.headers.get('X-Query-Event-Token');

        const products = await response.json();
        this.renderResults(products);
      } catch (err) {
        if (err.name === 'AbortError') return;
        this.resultsEl.innerHTML = `<div class="ss-results-empty" style="color: #EF4444">Error loading results. Please try again.</div>`;
      } finally {
        if (this.searchController === controller) {
          this.loaderEl.classList.remove('ss-active');
        }
      }
    }

    renderResults(products) {
      if (!products || products.length === 0) {
        this.resultsEl.innerHTML = `
          <div class="ss-results-empty">
            <svg class="ss-results-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/><path d="M8.5 11h5"/>
            </svg>
            No results found. Try searching for something else.
          </div>
        `;
        return;
      }

      this.resultsEl.innerHTML = products
        .map((p) => {
          const rawScore = typeof p.score === 'number' && Number.isFinite(p.score) ? p.score : 0;
          const scorePercent = Math.round(Math.max(0, Math.min(1, rawScore)) * 100);
          const numericPrice = typeof p.price === 'number' && Number.isFinite(p.price) ? p.price : null;
          const showPrice = Boolean(this.config.show_price && numericPrice !== null);
          const productUrl = this.safeUrl(p.product_url);
          const imageUrl = this.safeUrl(p.image_url);
          const productId = this.escapeHtml(p.id);
          const title = this.escapeHtml(p.title);
          const description = this.escapeHtml(p.description);
          
          return `
            <a href="${productUrl}" class="ss-card" data-product-id="${productId}">
              ${imageUrl !== '#'
                ? `<img src="${imageUrl}" alt="${title}" class="ss-card-img" />`
                : `<div class="ss-card-fallback-img" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m7.5 4.3 9 5.2"/><path d="M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg></div>`
              }
              <div class="ss-card-details">
                <h4 class="ss-card-title">${title}</h4>
                ${showPrice ? `<span class="ss-card-price">$${numericPrice.toFixed(2)}</span>` : ''}
                ${p.description ? `<p class="ss-card-desc">${description}</p>` : ''}
                <span class="ss-card-match">${scorePercent}% Match</span>
              </div>
            </a>
          `;
        })
        .join('');

      // Add click tracking event listeners to search cards
      this.resultsEl.querySelectorAll('.ss-card').forEach((card) => {
        card.addEventListener('click', () => {
          const productId = card.getAttribute('data-product-id');
          this.trackClick(productId);
        });
      });
    }

    async trackClick(productId) {
      if (!this.currentQueryEventToken) return;

      const payload = JSON.stringify({
        query_event_token: this.currentQueryEventToken,
        clicked_product_id: productId
      });
      try {
        await fetch(`${this.apiBase}/analytics/click`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: payload,
          keepalive: true
        });
      } catch (err) {
        console.error('Click conversion tracking failed', err);
      }
    }
  }

  // Expose to window
  window.SmartSearchWidget = SmartSearchWidget;

  function autoInitFromScript() {
    if (window.ssWidgetInstance) return;
    const candidate =
      (currentScriptEl && currentScriptEl.dataset && currentScriptEl.dataset.storeId && currentScriptEl) ||
      document.querySelector('script[data-store-id][data-widget-token]');
    if (!candidate) return;

    const storeId = candidate.getAttribute('data-store-id');
    const widgetToken = candidate.getAttribute('data-widget-token');
    if (!storeId || !widgetToken) return;

    let apiBase = candidate.getAttribute('data-api-url');
    if (!apiBase) {
      try {
        const scriptOrigin = candidate.src
          ? new URL(candidate.src, window.location.href).origin
          : window.location.origin;
        apiBase = `${scriptOrigin}/api/v1`;
      } catch {
        apiBase = '/api/v1';
      }
    }

    const nonce = candidate.nonce || candidate.getAttribute('nonce') || '';
    window.ssWidgetInstance = new SmartSearchWidget(storeId, apiBase, widgetToken, { nonce });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInitFromScript);
  } else {
    autoInitFromScript();
  }
})();
