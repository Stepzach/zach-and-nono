import { api, setImage, monthNames, dateText } from './api.js?v=6';
import { datesPanel } from './dates.js?v=6';
import { captureDate } from './capture.js';
import { compressPhoto } from './compress.js';

function element(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, action, className = '') {
  const node = element('button', className, text);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function field(name, input) {
  const label = element('label', 'pm-field');
  label.append(element('span', '', name), input);
  return label;
}

function image(src, alt = '') {
  const img = element('img');
  img.decoding = 'async';
  img.loading = 'lazy';
  img.alt = alt;
  setImage(img, src);
  return img;
}

export function showManager({ albums, photo, onChange, onLock }) {
  if (document.querySelector('#photo-manager[open]')) return;
  const names = albums.map(a => a.name).sort((a, b) => a.localeCompare(b, 'en'));
  const library = albums.flatMap(a => a.photos.map(p => ({ ...p, category: a.name })));
  const queue = new Set();
  let changed = false;
  let writing = false;
  let preparing = false;
  let preparationCount = 0;
  let closed = false;
  let screen;

  const dlg = element('dialog');
  dlg.id = 'photo-manager';
  dlg.setAttribute('aria-labelledby', 'pm-title');
  const heading = element('div', 'pm-heading');
  const title = element('h2', '', 'Manage photos');
  title.id = 'pm-title';
  const close = button('×', () => dlg.close(), 'pm-cross');
  close.setAttribute('aria-label', 'Close');
  heading.append(title, close);

  const tabs = element('div', 'pm-tabs');
  const body = element('div', 'pm-body');
  const footer = element('div', 'pm-footer');
  const status = element('p', 'pm-status');
  status.setAttribute('role', 'status');
  const progress = element('progress');
  progress.hidden = true;
  progress.setAttribute('aria-label', 'Upload progress');
  const controls = element('div', 'pm-controls');
  const signOut = button('Sign out', () => finish(true), 'pm-link');
  const actions = element('div', 'pm-actions');
  controls.append(signOut, actions);
  footer.append(progress, status, controls);
  dlg.append(heading, tabs, body, footer);
  document.body.append(dlg);
  dlg.addEventListener('keydown', event => event.stopPropagation());
  dlg.addEventListener('click', event => {
    event.stopPropagation();
    if (event.target !== dlg || writing || queue.size) return;
    const rect = dlg.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dlg.close();
  });
  dlg.addEventListener('cancel', event => {
    if (writing) event.preventDefault();
  });
  dlg.addEventListener('close', () => finish(false), { once: true });

  function finish(lock = false) {
    if (closed) return;
    closed = true;
    if (dlg.open) dlg.close();
    dlg.remove();
    for (const row of queue) if (row.url) URL.revokeObjectURL(row.url);
    queue.clear();
    if (lock) onLock();
    else if (changed) onChange();
  }

  function announce(message = '', error = false) {
    status.classList.toggle('pm-error', error);
    status.textContent = message;
  }

  function busy(value) {
    writing = value;
    close.disabled = signOut.disabled = value;
    body.inert = actions.inert = tabs.inert = value;
    body.setAttribute('aria-busy', String(value));
    if (!value) progress.hidden = true;
  }

  async function request(path, method = 'GET', data) {
    const headers = { Accept: 'application/json' };
    if (method !== 'GET') headers['X-Gallery'] = '1';
    if (data && !(data instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      data = JSON.stringify(data);
    }
    const options = { method, headers, body: data, cache: 'no-store' };
    if (typeof AbortSignal.timeout === 'function') options.signal = AbortSignal.timeout(60000);
    const result = await api('/api/' + path, options);
    if (result.status === 401) {
      finish(true);
      throw new Error('Session expired.');
    }
    if (!result.ok) {
      const problem = await result.json().catch(() => null);
      throw new Error(problem?.error || 'Could not save your changes. Try again.');
    }
    return result;
  }

  async function save(path, method, data) {
    if (writing || closed) return;
    busy(true);
    announce('Saving…');
    try {
      await request(path, method, data);
      changed = true;
      finish();
    } catch (error) {
      busy(false);
      announce(error.message, true);
    }
  }

  function show(name, panel, ...buttons) {
    screen = name;
    announce();
    body.replaceChildren(panel);
    body.scrollTop = 0;
    actions.replaceChildren(...buttons);
    for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.view === name));
  }

  function caption(value = '') {
    const input = element('input');
    input.type = 'text';
    input.maxLength = 200;
    input.value = value;
    input.placeholder = 'Add a label (optional)';
    return input;
  }

  function details(form, item = {}) {
    const group = element('div', 'pm-details');
    const select = element('select');
    select.required = true;
    const choose = new Option('Choose a category', '');
    choose.disabled = true;
    const create = new Option('+ New category', 'new');
    select.append(choose, create);
    names.forEach((name, idx) => select.add(new Option(name, String(idx))));
    const current = names.indexOf(item.category);
    select.value = current >= 0 ? String(current) : names.length ? '' : 'new';

    const year = element('input');
    year.type = 'text';
    year.inputMode = 'numeric';
    year.required = true;
    year.pattern = '[1-9][0-9]{3}';
    year.maxLength = 4;
    year.value = item.year || new Date().getFullYear();
    const month = element('select');
    month.add(new Option('Unknown', '0'));
    monthNames.forEach((name, i) => month.add(new Option(name, String(i+1))));
    month.value = String(item.month || 0);
    group.append(field('Month', month), field('Year', year));

    const custom = element('input');
    custom.required = true;
    custom.maxLength = 60;
    custom.pattern = '.*\\S.*';
    const newField = field('New category name', custom);
    function update() {
      newField.hidden = custom.disabled = select.value !== 'new';
    }
    update();
    select.onchange = () => {
      update();
      if (!custom.disabled) custom.focus();
    };
    form.append(field('Category', select), newField, group);
    return () => ({
      category: select.value === 'new' ? custom.value.trim() : names[Number(select.value)],
      month: Number(month.value), year: Number(year.value)
    });
  }

  // Keep the draft intact when switching between Upload, Edit and Bin.
  const upload = element('form', 'pm-stack');
  const picker = element('input');
  picker.type = 'file';
  picker.accept = 'image/*';
  picker.multiple = true;
  picker.hidden = true;
  const pick = button('', () => picker.click(), 'pm-picker');
  const pickLabel = element('strong');
  const hint = element('span', '', 'Drop photos here or select from your device.');
  pick.append(pickLabel, hint);
  const message = element('p', 'pm-note', 'Photos are compressed on your device before upload.');
  const metadata = element('div', 'pm-stack');
  const readUpload = details(metadata);
  const rows = element('div', 'pm-rows');
  const automatic = element('input');
  automatic.type = 'checkbox';
  automatic.checked = true;
  const useCapture = element('label', 'pm-capture');
  useCapture.append(automatic, element('span', '', 'Use the dates saved by the camera'));
  const fallback = element('p', 'pm-note', 'Choose a date for the photos without one.');
  automatic.onchange = () => updateUpload();
  upload.append(picker, pick, message, useCapture, fallback, metadata, rows);
  const send = button('', () => upload.requestSubmit(), 'pm-primary');
  picker.onchange = () => {
    prepare(Array.from(picker.files));
    picker.value = '';
  };
  pick.ondragover = event => {
    event.preventDefault();
    pick.classList.add('pm-drag');
  };
  pick.ondragleave = () => pick.classList.remove('pm-drag');
  pick.ondrop = event => {
    event.preventDefault();
    pick.classList.remove('pm-drag');
    prepare(Array.from(event.dataTransfer.files));
  };

  function updateUpload() {
    const ready = [...queue].filter(row => row.data);
    const count = ready.length;
    const known = ready.filter(row => row.captured).length;
    useCapture.hidden = !known;
    const usingDates = automatic.checked && known > 0;
    fallback.hidden = !usingDates || count === known;
    const manual = metadata.querySelector('.pm-details');
    manual.hidden = usingDates && count === known;
    for (const field of manual.querySelectorAll('input,select')) field.disabled = manual.hidden;
    for (const row of ready) {
      row.info.textContent = [usingDates ? (row.captured ? dateText(row.captured) : 'No camera date') : '', row.size].filter(Boolean).join(' · ');
    }
    send.disabled = preparing || !count;
    send.hidden = !queue.size;
    send.textContent = count <= 1 ? 'Upload photo' : 'Upload ' + count + ' photos';
    pick.disabled = preparing;
    pick.classList.toggle('pm-more', !!queue.size);
    pickLabel.textContent = preparing ? 'Preparing ' + preparationCount :
      queue.size ? '+ Add more photos' : 'Choose photos';
    hint.hidden = !!queue.size;
    metadata.hidden = !queue.size;
  }

  function remove(row) {
    if (row.url) URL.revokeObjectURL(row.url);
    row.node.remove();
    queue.delete(row);
    updateUpload();
  }

  async function prepare(files) {
    if (preparing || writing || !files.length) return;
    preparing = true;
    announce();
    for (const [index, file] of files.entries()) {
      if (closed) break;
      preparationCount = (index + 1) + ' / ' + files.length;
      const row = { node: element('div', 'pm-row'), input: caption() };
      const preview = element('div', 'pm-preview');
      const text = element('div', 'pm-row-text');
      const info = element('span', 'pm-note', file.name);
      row.input.setAttribute('aria-label', 'Label for ' + file.name);
      const discard = button('×', () => remove(row), 'pm-cross');
      discard.setAttribute('aria-label', 'Remove ' + file.name);
      text.append(row.input, info);
      row.node.append(preview, text, discard);
      queue.add(row);
      rows.append(row.node);
      updateUpload();
      try {
        // Encode one at a time. Retain only compressed data and thumbnail previews.
        row.captured = await captureDate(file).catch(() => null);
        const data = await compressPhoto(file);
        if (closed || !queue.has(row)) continue;
        row.data = data;
        row.url = URL.createObjectURL(data.thumb);
        preview.append(image(row.url));
        const kb = Math.ceil((data.full.size + data.thumb.size) / 1000);
        row.info = info;
        info.textContent = row.size = data.width + ' × ' + data.height + ' · ' + kb + ' KB';
      } catch (error) {
        row.input.hidden = true;
        info.classList.add('pm-error');
        info.textContent = file.name + ' — ' + error.message;
      }
    }
    preparing = false;
    updateUpload();
    if (screen === 'upload' && !closed) {
      const count = [...queue].filter(row => row.data).length;
      announce(count + ' of ' + queue.size + ' ready');
    }
  }

  upload.onsubmit = async event => {
    event.preventDefault();
    if (writing || preparing || closed) return;
    const batch = [...queue].filter(row => row.data);
    if (!batch.length) return;
    const shared = readUpload();
    const { category } = shared;
    busy(true);
    progress.max = batch.length;
    progress.value = 0;
    progress.hidden = false;
    try {
      for (const [index, row] of batch.entries()) {
        if (closed) return;
        announce('Uploading ' + (index + 1) + ' / ' + batch.length);
        const data = new FormData();
        for (const key of ['full', 'thumb']) {
          const blob = row.data[key];
          data.append(key, blob, key + (blob.type === 'image/webp' ? '.webp' : '.jpg'));
        }
        data.append('width', row.data.width);
        data.append('height', row.data.height);
        data.append('caption', row.input.value.trim());
        const date = automatic.checked && row.captured ? row.captured : shared;
        data.append('year', date.year);
        data.append('month', date.month);
        data.append('category', category);
        await request('photos', 'POST', data);
        changed = true;
        progress.value = index + 1;
        remove(row);
        row.data = null;
      }
      if (!queue.size) finish();
      else announce('Uploads saved. Some files could not be prepared.', true);
    } catch (error) {
      const count = progress.value;
      announce((count ? count + ' saved. ' : '') + error.message, true);
    } finally {
      busy(false);
    }
  };

  function edit(item) {
    const form = element('form', 'pm-stack');
    const preview = image(item.src, item.alt || item.caption);
    preview.className = 'pm-edit-preview';
    const input = caption(item.caption);
    form.append(preview, field('Label', input));
    const read = details(form, item);
    const path = 'photos/' + encodeURIComponent(item.id);
    const submit = button('Save', () => form.requestSubmit(), 'pm-primary');
    form.onsubmit = event => {
      event.preventDefault();
      return save(path, 'PATCH', { ...read(), caption: input.value.trim() });
    };
    const erase = button('Delete', () => {
      const confirmation = element('div', 'pm-stack');
      confirmation.append(preview, element('h3', '', 'Move this photo to the bin?'),
        element('p', 'pm-note', 'This removes it from the gallery for everyone. You can restore it for 30 days.'));
      const cancel = button('Cancel', () => {
        form.prepend(preview);
        show('edit', form, erase, submit);
        erase.focus();
      }, 'pm-link');
      show('edit', confirmation, cancel, button('Delete', () => save(path, 'DELETE'), 'pm-primary pm-danger'));
      cancel.focus();
    }, 'pm-delete');
    show('edit', form, erase, submit);
    input.focus({ preventScroll: true });
  }

  function browse() {
    const panel = element('div', 'pm-stack');
    const search = element('input');
    search.type = 'search';
    search.placeholder = 'Search by label, year or category';
    search.setAttribute('aria-label', search.placeholder);
    const grid = element('div', 'pm-grid');
    const empty = element('p', 'pm-note', 'No photos found.');
    panel.append(search, grid, empty);
    const labels = library.map((p, i) => {
      const info = [p.caption || p.alt || 'Photo ' + (i + 1), p.category, dateText(p)].join(', ');
      const tile = button('', () => edit(p));
      tile.append(image(p.src, info));
      tile.title = info;
      grid.append(tile);
      return { tile, info: info.toLowerCase() };
    });
    search.oninput = () => {
      const key = search.value.trim().toLowerCase();
      for (const row of labels) row.tile.hidden = !row.info.includes(key);
      empty.hidden = labels.some(row => !row.tile.hidden);
    };
    search.oninput();
    show('edit', panel);
  }

  async function trash() {
    const panel = element('div', 'pm-stack');
    panel.append(element('p', 'pm-note', 'You can restore deleted photos for 30 days.'));
    show('trash', panel);
    announce('Loading…');
    try {
      const { photos } = await (await request('trash')).json();
      if (closed || !panel.isConnected) return;
      announce(photos.length ? '' : 'The bin is empty.');
      for (const p of photos) {
        const row = element('div', 'pm-row');
        const text = element('div', 'pm-row-text');
        const days = Math.max(0, Math.ceil(30 - (Date.now() - Date.parse(p.deletedAt)) / 86400000));
        const remaining = days === 1 ? '1 day left' : days + ' days left';
        text.append(element('strong', '', p.caption || p.category), element('span', 'pm-note', dateText(p) + ' · ' + remaining));
        const restore = button('Restore', () => save('photos/' + encodeURIComponent(p.id) + '/restore', 'POST'), 'pm-link');
        row.append(image(p.src), text, restore);
        panel.append(row);
      }
    } catch (error) {
      if (panel.isConnected) announce(error.message, true);
    }
  }

  async function saveDates(path, method, data) {
    if (writing || closed) return;
    busy(true);
    announce('Saving dates…');
    try {
      const result = await request(path, method, data);
      changed = true;
      const { saved } = await result.json();
      if (saved !== data.ids.length) { finish(); return; }
      const ids = new Set(data.ids);
      for (const item of library) {
        if (ids.has(item.id)) { item.month=data.month; item.year=data.year; }
      }
      dates();
      announce(dateText(data) + ' saved for ' + saved + (saved === 1 ? ' photo.' : ' photos.'));
    } catch (error) { announce(error.message, true); }
    finally { busy(false); }
  }
  function dates() {
    datesPanel({library,show,save:saveDates,announce,button,element});
  }
  const sections = [
    ['upload', 'Upload', () => show('upload', upload, send)],
    ['edit', 'Photos', browse],
    ['dates', 'Dates', dates],
    ['trash', 'Bin', trash]
  ];
  for (const [name, label, action] of sections) {
    const tab = button(label, action);
    tab.dataset.view = name;
    tabs.append(tab);
  }
  updateUpload();
  if (photo) edit(library.find(p => p.id === photo.id) || photo);
  else show('upload', upload, send);
  dlg.showModal();
  if (!photo) pick.focus({ preventScroll: true });
}
