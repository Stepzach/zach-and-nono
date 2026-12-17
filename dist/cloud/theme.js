// One switch for the entrance and the gallery. The URL also records the choice
// for shared links and the browser's Back and Forward buttons.
(() => {
  const inNotes = () => /^#notes(?:\/|$)/.test(location.hash);
  let pending;

  customElements.define('gallery-collection', class extends HTMLElement {
    connectedCallback() {
      this.innerHTML = `
        <button id="collection-toggle" type="button" role="switch" aria-label="Show notes" aria-description="Switch between photos and notes">
          <svg class="photos-icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="2.75" y="3.5" width="18.5" height="17" rx="3"/>
            <circle cx="8.25" cy="9" r="1.7"/>
            <path d="m3.5 18 4-4 3 3 6.5-7 4 4.5"/>
          </svg>
          <svg class="notes-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 2.5h8.25L20 7.25V19a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 19V5a2.5 2.5 0 0 1 2.5-2.5Z"/>
            <path d="M14.5 3v5h5M8 12h8m-8 4h5.5"/>
          </svg>
        </button>`;
      this.button = this.querySelector('button');
      this.button.onclick = () => this.select(!inNotes());
      this.button.onkeydown = event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        this.select(event.key === 'ArrowRight');
      };
      this.sync = () => {
        const notes = inNotes();
        this.button.setAttribute('aria-checked', String(notes));
        this.button.title = notes ? 'Switch to photos' : 'Switch to notes';
      };
      this.sync();
      window.addEventListener('hashchange', this.sync);

      // The gallery replaces its toolbar when it switches collections.
      if (pending?.notes === inNotes()) {
        this.button.dataset.slide = pending.notes ? 'right' : 'left';
        if (pending.focus) requestAnimationFrame(() => {
          if (this.isConnected) this.button.focus({preventScroll: true});
        });
      }
      pending = null;
    }

    select(notes) {
      if (notes === inNotes()) return;
      const route = location.hash.slice(1).replace(/^notes(?:\/|$)/, '').split('/')[0];
      const view = route === 'albums' ? 'albums' : route === 'list' || route === 'grid' ? 'list' : '';
      if (this.closest('header')) pending = {notes, focus: document.activeElement === this.button};
      location.hash = [notes ? 'notes' : '', view].filter(Boolean).join('/');
      this.sync();
    }

    disconnectedCallback() {
      window.removeEventListener('hashchange', this.sync);
    }
  });
})();
