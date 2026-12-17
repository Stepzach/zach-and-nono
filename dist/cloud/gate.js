const digits = 6;
const messages = {
  pending: 'Checking code…',
  short: 'Enter exactly 6 digits.',
  wrong: 'Incorrect code. Please try again.',
  wait: 'Too many attempts. Wait a little before trying again.',
  offline: 'Couldn’t reach the gallery. Check your connection and try again.'
};

// Phone keyboards can shrink and pan the visual viewport without changing the
// height of the page. Keep the form centred in just the area above the keyboard.
function fitGate(gate, code) {
  const viewport = window.visualViewport;
  const controller = new AbortController();
  const options = {signal: controller.signal, passive: true};
  let frame;
  function fit() {
    frame = 0;
    if (!gate.isConnected || viewport?.scale > 1.01) return; // Allow manual zoom.
    const height = Math.round(viewport?.height || window.innerHeight);
    gate.style.top = Math.max(0, Math.round(viewport?.offsetTop || 0)) + 'px';
    gate.style.height = height + 'px';
    gate.dataset.fit = height < 275 ? 'short' : height < 510 ? 'compact' : 'full';

    // Extra-large text or a landscape keyboard can leave very little room.
    // Scroll only the form container, never the whole window.
    if (document.activeElement !== code || gate.scrollHeight <= gate.clientHeight) return;
    const box = code.getBoundingClientRect();
    const area = gate.getBoundingClientRect();
    if (box.bottom > area.bottom - 10) gate.scrollTop += Math.ceil(box.bottom - area.bottom + 10);
    else if (box.top < area.top + 10) gate.scrollTop -= Math.ceil(area.top + 10 - box.top);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(fit);
  }
  window.addEventListener('resize', schedule, options);
  viewport?.addEventListener('resize', schedule, options);
  viewport?.addEventListener('scroll', schedule, options);
  code.addEventListener('focus', schedule, options);
  fit();
  return () => {
    controller.abort();
    if (frame) cancelAnimationFrame(frame);
  };
}

// No photo, caption or other archive content is needed to render the locked state.
export async function enter(login) {
  const gate = document.createElement('main');
  gate.id = 'archive-gate';
  gate.setAttribute('aria-labelledby', 'gate-title');
  gate.innerHTML = `
    <gallery-collection></gallery-collection>
    <form novalidate autocomplete="off">
      <div class="gate-mark" aria-hidden="true">
        <svg viewBox="0 0 30 34" width="27" height="31" fill="none" stroke="currentColor" stroke-width="1.65">
          <path d="M7.5 14V9a7.5 7.5 0 0 1 15 0v5"/>
          <rect x="2.5" y="13.5" width="25" height="18.5" rx="4"/>
          <path d="M15 27c-.6-.6-4.7-3.2-4.7-5.6a2.6 2.6 0 0 1 4.7-1.5 2.6 2.6 0 0 1 4.7 1.5C19.7 23.8 15.6 26.4 15 27Z"
                fill="currentColor" stroke="none"/>
        </svg>
      </div>
      <h1 id="gate-title">Zach <em>&amp;</em> Nono</h1>
      <label for="gate-code">Enter our six-digit code</label>
      <div class="gate-digits">
        <input id="gate-code" type="password" inputmode="numeric" enterkeyhint="go" autocomplete="off"
               required aria-describedby="gate-message" spellcheck="false" autocapitalize="none" autofocus>
        <div class="gate-slots" aria-hidden="true"></div>
      </div>
      <p id="gate-message" role="status" aria-live="polite" aria-atomic="true"></p>
    </form>`;
  const form = gate.querySelector('form');
  const code = gate.querySelector('input');
  code.maxLength = digits;
  code.pattern = '[0-9]{' + digits + '}';
  const slots = Array.from({ length: digits }, () => document.createElement('span'));
  gate.querySelector('.gate-slots').append(...slots);
  const message = gate.querySelector('#gate-message');
  let state = '';

  function display(next) {
    state = next;
    const pending = state === 'pending';
    code.readOnly = pending;
    code.setAttribute('aria-invalid', String(state === 'short' || state === 'wrong'));
    form.setAttribute('aria-busy', String(pending));
    form.dataset.state = state;
    message.textContent = messages[state] || '';
    paintSlots();
  }

  function paintSlots() {
    const caret = code.selectionStart ?? code.value.length;
    slots.forEach((slot, index) => {
      slot.classList.toggle('entered', index < code.value.length);
      slot.classList.toggle('current', index === caret && !code.readOnly);
    });
  }

  return new Promise(resolve => {
    async function submit() {
      if (state === 'pending' || !gate.isConnected) return;
      if (code.value.length !== digits) {
        display('short');
        code.focus();
        return;
      }
      display('pending');
      // Dismiss the keyboard while the gallery loads, before its first layout.
      code.blur();
      try {
        // Keep the PIN a string, including any leading zeroes. Only the server verifies it.
        const result = await login(code.value);
        code.value = '';
        stopFitting();
        gate.remove();
        resolve(result);
      } catch (error) {
        code.value = '';
        display(error?.status === 401 ? 'wrong' : error?.status === 429 ? 'wait' : 'offline');
        code.focus({ preventScroll: true });
      }
    }

    function update() {
      if (state === 'pending') return;
      code.value = code.value.normalize('NFKC').replace(/[^0-9]/g, '').slice(0, digits);
      display('');
      if (code.value.length === digits) void submit();
    }

    form.onsubmit = event => { event.preventDefault(); void submit(); };
    code.oninput = event => { if (!event.isComposing) update(); };
    code.oncompositionend = update;
    code.onpaste = event => {
      if (!event.clipboardData || code.readOnly) return;
      event.preventDefault();
      const pasted = event.clipboardData.getData('text').normalize('NFKC').replace(/[^0-9]/g, '');
      if (!pasted) return;
      if (pasted.length > digits) { display('short'); return; }
      if (pasted.length === digits) code.value = pasted;
      else code.setRangeText(pasted, code.selectionStart, code.selectionEnd, 'end');
      update();
    };
    code.onclick = () => {
      if (code.selectionStart === code.selectionEnd) code.setSelectionRange(code.value.length, code.value.length);
      paintSlots();
    };
    code.onkeyup = code.onselect = code.onfocus = paintSlots;
    gate.addEventListener('keydown', event => event.stopPropagation());
    gate.addEventListener('click', event => event.stopPropagation());
    display('');
    document.body.append(gate);
    const stopFitting = fitGate(gate, code);
    code.focus({ preventScroll: true });
  });
}
