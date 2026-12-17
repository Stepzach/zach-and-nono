import { api, setImage, monthNames, dateText } from './api.js?v=14';
import { canonicalCategory } from './categories.js?v=14';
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

function headerButton(label, action, className, path) {
  const node = button('', action, className);
  node.setAttribute('aria-label', label);
  node.title = label;
  node.innerHTML = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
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

export function showManager({ albums, mode='edit', onChange }) {
  if (document.querySelector('#photo-manager[open]')) return;
  const keyFor = name => name.trim().replace(/\s+/g,' ').replace(/’/g,"'").toLowerCase();
  const names = [...new Set(albums.map(a => canonicalCategory(a.name)).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'en'));
  const library = [...new Map(albums.flatMap(a => a.photos.map(p => [p.id, p]))).values()];
  const queue = new Set();
  let changed = false;
  let writing = false;
  let preparing = false;
  let preparationCount = 0;
  let closed = false;
  let screen;
  let openPicker;
  let pickerNumber = 0;

  const dlg = element('dialog');
  dlg.id = 'photo-manager';
  dlg.dataset.mode = mode;
  dlg.setAttribute('aria-labelledby', 'pm-title');
  const heading = element('div', 'pm-heading');
  const title = element('h2', '', 'Edit photos');
  title.id = 'pm-title';
  const close = headerButton('Close', () => dlg.close(), 'pm-cross', 'M4.5 4.5l15 15m0-15-15 15');

  const body = element('div', 'pm-body');
  const footer = element('div', 'pm-footer');
  const status = element('p', 'pm-status');
  status.setAttribute('role', 'status');
  const progress = element('progress');
  progress.hidden = true;
  progress.setAttribute('aria-label', 'Upload progress');
  const actions = element('div', 'pm-actions');
  footer.append(progress, status, actions);
  dlg.append(heading, body, footer);
  document.body.append(dlg);
  dlg.addEventListener('keydown', event => event.stopPropagation());
  dlg.addEventListener('focusin', closeOtherPicker);
  dlg.addEventListener('click', closeOtherPicker, true);
  function closeOtherPicker(event) {
    if (openPicker && !openPicker.root.contains(event.target)) openPicker.hide();
  }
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
  dlg.addEventListener('close', finish, { once: true });

  // Keep the sheet and its fixed actions in the visible part of the screen.
  const viewport = window.visualViewport;
  let frame;
  function fitSheet() {
    frame = null;
    if (closed || !viewport || viewport.scale > 1.01) return;
    const height = Math.round(viewport.height);
    dlg.style.setProperty('--pm-height', height + 'px');
    dlg.style.setProperty('--pm-top', Math.max(0, Math.round(viewport.offsetTop)) + 'px');
    dlg.classList.toggle('pm-short', height < 510);
    const focused = document.activeElement;
    if (!body.contains(focused) || !focused.matches('input,select')) return;
    const field = focused.getBoundingClientRect(), bounds = body.getBoundingClientRect();
    if (field.bottom > bounds.bottom - 8) body.scrollTop += field.bottom - bounds.bottom + 8;
    else if (field.top < bounds.top + 8) body.scrollTop -= bounds.top + 8 - field.top;
  }
  function scheduleFit() {
    if (frame == null) frame = requestAnimationFrame(fitSheet);
  }
  function finish() {
    if (closed) return;
    closed = true;
    viewport?.removeEventListener('resize', scheduleFit);
    viewport?.removeEventListener('scroll', scheduleFit);
    if (frame != null) cancelAnimationFrame(frame);
    if (dlg.open) dlg.close();
    dlg.remove();
    for (const row of queue) if (row.url) URL.revokeObjectURL(row.url);
    queue.clear();
    if (changed) onChange();
  }

  function announce(message = '', error = false) {
    status.classList.toggle('pm-error', error);
    status.textContent = message;
  }

  function busy(value) {
    writing = value;
    close.disabled = value;
    heading.inert = body.inert = actions.inert = value;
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
    if (method==='DELETE') headers['X-Confirm-Delete']='permanent';
    const options = { method, headers, body: data, cache: 'no-store' };
    if (typeof AbortSignal.timeout === 'function') options.signal = AbortSignal.timeout(60000);
    const result = await api('/api/' + path, options);
    if (result.status === 401) {
      // The API has already invalidated this session and returned to the PIN screen.
      changed = false;
      finish();
      throw new Error('Session expired.');
    }
    if (!result.ok) {
      const problem = await result.json().catch(() => null);
      throw new Error(problem?.error || 'Could not save your changes. Try again.');
    }
    return result;
  }

  async function save(path, method, data, onSaved = finish) {
    if (writing || closed) return;
    busy(true);
    announce('Saving…');
    try {
      await request(path, method, data);
    } catch (error) {
      announce(error.message, true);
      return;
    } finally {
      busy(false);
    }
    changed = true;
    onSaved();
  }

  function show(name, panel, ...buttons) {
    openPicker?.hide();
    screen = name;
    announce();
    body.replaceChildren(panel);
    body.scrollTop = 0;
    actions.replaceChildren(...buttons);
    footer.hidden = !buttons.length;
    title.textContent = name==='upload' ? 'Upload photos' : 'Edit photos';
    heading.replaceChildren(title, close);
  }

  function caption(value = '') {
    const input = element('input');
    input.type = 'text';
    input.maxLength = 200;
    input.value = value;
    input.placeholder = 'Add a note (optional)';
    return input;
  }

  function categoryPicker(form, item) {
    const selected = new Set((item.categories ?? [item.category]).map(canonicalCategory).filter(Boolean));
    const root = element('div', 'pm-field pm-categories');
    const header = element('div', 'pm-cat-label', 'Categories');
    const count = element('span');
    count.setAttribute('aria-live', 'polite');
    header.append(count);
    const box = element('div', 'pm-cat-box');
    const tags = element('div', 'pm-tags');
    const trigger = button('', () => menu.hidden ? open() : hide(), 'pm-cat-toggle');
    const menu = element('div', 'flyout pm-cat-menu');
    menu.id = 'pm-category-options-' + ++pickerNumber;
    menu.hidden = true;
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', 'Select up to three categories');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', menu.id);
    trigger.append(element('span','chevron'));
    box.append(trigger, tags);
    const options = new Map();
    const create = button('+ New category', () => {
      hide();
      creator.hidden = false;
      custom.focus();
    }, 'pm-cat-new');
    const creator = element('div','pm-cat-create');
    const custom = element('input');
    custom.placeholder = 'New category name';
    custom.setAttribute('aria-label', custom.placeholder);
    custom.maxLength = 60;
    creator.hidden = true;
    const cancel = button('×', () => {
      custom.value = '';
      creator.hidden = true;
      announce();
      trigger.focus();
    }, 'pm-cross');
    cancel.setAttribute('aria-label','Cancel new category');
    creator.append(custom, button('Add', () => { if (addCustom()) trigger.focus(); }, 'pm-link'), cancel);
    custom.onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        if (addCustom()) trigger.focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancel.click();
      }
    };
    menu.append(create);
    names.forEach(addOption);
    root.append(header, box, menu, creator);
    form.append(root);

    function addOption(name) {
      const option = button(name, () => {
        if (selected.has(name)) selected.delete(name);
        else if (selected.size < 3) selected.add(name);
        render();
      });
      menu.insertBefore(option, create);
      options.set(name, option);
    }
    function addCustom() {
      const text = canonicalCategory(custom.value);
      if (!text) {
        announce(custom.value.trim() ? 'Please choose another category name.' : 'Enter a category name.', true);
        custom.focus();
        return false;
      }
      const key = keyFor(text);
      const name = names.find(n => keyFor(n) === key) || text;
      if (selected.size >= 3 && !selected.has(name)) {
        announce('Remove a category before adding another.', true);
        return false;
      }
      if (!names.includes(name)) names.push(name);
      if (!options.has(name)) addOption(name);
      selected.add(name);
      custom.value = '';
      creator.hidden = true;
      render();
      return true;
    }
    function render() {
      announce();
      count.textContent = selected.size ? selected.size + ' of 3' : 'Up to 3';
      trigger.setAttribute('aria-label', selected.size ? 'Categories, ' + [...selected].join(', ') : 'Choose a category');
      tags.replaceChildren();
      if (!selected.size) tags.append(element('span', 'pm-cat-hint', 'Choose a category'));
      for (const name of selected) {
        const tag = element('span', 'pm-tag');
        const remove = button('×', () => {
          selected.delete(name);
          render();
          trigger.focus({preventScroll:true});
        });
        remove.setAttribute('aria-label', 'Remove ' + name);
        tag.append(element('span', '', name), remove);
        tags.append(tag);
      }
      create.disabled = selected.size >= 3;
      for (const [name, option] of options) {
        option.setAttribute('aria-pressed', String(selected.has(name)));
        option.disabled = selected.size >= 3 && !selected.has(name);
      }
    }
    function hide() {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded','false');
      openPicker = null;
    }
    function open() {
      if (!creator.hidden && !addCustom()) return;
      // Offer newly created categories on the other photos without selecting them.
      const added = names.filter(name => !options.has(name));
      if (added.length) {
        added.forEach(addOption);
        render();
      }
      menu.hidden = false;
      trigger.setAttribute('aria-expanded','true');
      openPicker = {root, hide};
      menu.scrollIntoView({block:'nearest'});
    }
    root.addEventListener('keydown', event => {
      if (creator.contains(event.target)) return;
      if (event.key === 'Escape' && !menu.hidden) {
        event.preventDefault();
        hide();
        trigger.focus();
        return;
      }
      if (!['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
      event.preventDefault();
      if (menu.hidden) open();
      if (menu.hidden) return;
      const enabled = [...menu.children].filter(b => !b.disabled);
      const current = enabled.indexOf(event.target);
      const last = enabled.length - 1;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? last :
        event.key === 'ArrowUp' ? (current <= 0 ? last : current - 1) : (current + 1) % enabled.length;
      enabled[next].focus();
    });
    render();
    return () => {
      if (!creator.hidden && !addCustom()) return null;
      if (selected.size < 1 || selected.size > 3) {
        announce('Choose one to three categories.', true);
        trigger.focus();
        open();
        return null;
      }
      return [...selected];
    };
  }

  function details(form, item = {}) {
    const readCategories = categoryPicker(form, item);
    const group = element('div', 'pm-details');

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

    form.append(group);
    return () => {
      const categories = readCategories();
      return categories && { category: categories[0], categories, month: Number(month.value), year: Number(year.value) };
    };
  }

  const upload = element('form', 'pm-stack');
  const picker = element('input');
  picker.type = 'file';
  picker.accept = 'image/*';
  picker.multiple = true;
  picker.hidden = true;
  const pick = button('', () => picker.click(), 'pm-picker');
  const pickLabel = element('strong');
  const hint = element('span', '', 'Or drop them here');
  pick.append(pickLabel, hint);
  const rows = element('div', 'pm-rows');
  const automatic = element('input');
  automatic.type = 'checkbox';
  automatic.checked = true;
  const useCapture = element('label', 'pm-capture');
  useCapture.append(automatic, element('span', '', 'Use the dates saved by the camera'));
  automatic.onchange = updateUpload;
  upload.append(picker, pick, useCapture, rows);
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
    useCapture.hidden = !ready.some(row => row.captured);
    const usingDates = automatic.checked && !useCapture.hidden;
    for (const row of ready) {
      const useCamera = usingDates && !!row.captured;
      row.manual.hidden = useCamera;
      for (const field of row.manual.querySelectorAll('input,select')) field.disabled = useCamera;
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
      const row = { node: element('div', 'pm-stack pm-upload-item'), input: caption() };
      row.node.setAttribute('role', 'group');
      row.node.setAttribute('aria-label', file.name);
      const summary = element('div', 'pm-row');
      const preview = element('div', 'pm-preview');
      const text = element('div', 'pm-row-text');
      const info = element('span', 'pm-note', file.name);
      row.input.setAttribute('aria-label', 'Note for ' + file.name);
      const discard = button('×', () => remove(row), 'pm-cross');
      discard.setAttribute('aria-label', 'Remove ' + file.name);
      text.append(row.input, info);
      summary.append(preview, text, discard);
      row.node.append(summary);
      queue.add(row);
      rows.append(row.node);
      updateUpload();
      try {
        // Encode one at a time. Retain only compressed data and thumbnail previews.
        row.captured = await captureDate(file).catch(() => null);
        const data = await compressPhoto(file);
        if (closed || !queue.has(row)) continue;
        row.url = URL.createObjectURL(data.thumb);
        preview.append(image(row.url));
        const kb = Math.ceil((data.full.size + data.thumb.size) / 1000);
        row.info = info;
        info.textContent = row.size = data.width + ' × ' + data.height + ' · ' + kb + ' KB';
        row.read = details(row.node, row.captured || {});
        row.manual = row.node.querySelector('.pm-details');
        row.data = data;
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
    // Validate every photo before sending the first, including those below the fold.
    const batch = [];
    for (const row of queue) {
      if (!row.data) continue;
      const metadata = row.read();
      if (!metadata) return;
      const date = automatic.checked && row.captured ? row.captured : metadata;
      batch.push({ row, date, categories: metadata.categories, note: row.input.value.trim() });
    }
    if (!batch.length) return;
    busy(true);
    progress.max = batch.length;
    progress.value = 0;
    progress.hidden = false;
    try {
      for (const [index, { row, date, categories, note }] of batch.entries()) {
        if (closed) return;
        announce('Uploading ' + (index + 1) + ' / ' + batch.length);
        const data = new FormData();
        for (const key of ['full', 'thumb']) {
          const blob = row.data[key];
          data.append(key, blob, key + (blob.type === 'image/webp' ? '.webp' : '.jpg'));
        }
        data.append('width', row.data.width);
        data.append('height', row.data.height);
        data.append('caption', note);
        data.append('year', date.year);
        data.append('month', date.month);
        data.append('category', categories[0]);
        data.append('categories', JSON.stringify(categories));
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

  function edit(item, goBack) {
    const form = element('form', 'pm-stack pm-edit');
    const wrap = element('div', 'pm-preview-wrap');
    const preview = image(item.src, item.alt || item.category);
    preview.className = 'pm-edit-preview';
    preview.loading = 'eager';
    if (item.width && item.height) {
      wrap.style.setProperty('--pm-ratio', String(item.width/item.height));
      preview.width = item.width;
      preview.height = item.height;
    }
    const back = headerButton('All photos', goBack, 'pm-back', 'M20 12H4m7-7-7 7 7 7');
    wrap.append(preview);
    const input = caption(item.caption);
    form.append(wrap, field('Note', input));
    const read = details(form, item);
    const path = 'photos/' + encodeURIComponent(item.id);
    const submit = button('Save', () => form.requestSubmit(), 'pm-primary');
    form.onsubmit = event => {
      event.preventDefault();
      const metadata = read();
      if (!metadata) return;
      const updates = { ...metadata, caption: input.value.trim() };
      return save(path, 'PATCH', updates, () => {
        Object.assign(item, updates);
        goBack();
      });
    };
    const erase = button('Delete', () => {
      const confirmation = element('div', 'pm-stack');
      confirmation.append(preview, element('h3', '', 'Delete this photo?'),
        element('p', 'pm-note', 'This removes it from the gallery for everyone. You can’t undo this.'));
      const cancel = button('Cancel', () => {
        wrap.append(preview);
        showForm();
        erase.focus();
      }, 'pm-link');
      show('edit', confirmation, cancel, button('Delete', () => save(path, 'DELETE'), 'pm-primary pm-danger'));
      cancel.focus();
    }, 'pm-delete');
    function showForm() {
      show('edit', form, erase, submit);
      heading.prepend(back);
    }
    showForm();
    back.focus({ preventScroll: true });
  }

  function browse() {
    const panel = element('div', 'pm-stack');
    const search = element('input');
    search.type = 'search';
    search.placeholder = 'Search notes, dates and albums';
    search.setAttribute('aria-label', search.placeholder);
    const grid = element('div', 'pm-grid');
    const empty = element('p', 'pm-note', 'No photos found.');
    panel.append(search, grid, empty);
    const searchText = new Map();
    const tiles = library.map((photo, i) => {
      // Keep the open editor current without rebuilding the gallery behind it.
      const p = { ...photo };
      const thumb = image(p.src);
      const badge = element('span', 'note-badge');
      badge.setAttribute('aria-hidden', 'true');
      function updateLabel() {
        const details = [p.alt || 'Photo ' + (i + 1), ...(p.categories || [p.category]), dateText(p)];
        badge.hidden = !p.caption?.trim();
        searchText.set(tile, [...details, p.caption].join(' ').toLowerCase());
        if (!badge.hidden) details.push('Has a note');
        const info = details.join(', ');
        tile.title = info;
        thumb.alt = info;
      }
      const tile = button('', () => {
        const scroll = body.scrollTop;
        edit(p, () => {
          updateLabel();
          filterTiles();
          show('edit', panel);
          body.scrollTop = scroll;
          // The updated photo may no longer match the current search.
          const target = tile.hidden ? tiles.find((t,j) => j > i && !t.hidden) || tiles.findLast(t => !t.hidden) : tile;
          (target || close).focus({preventScroll:true});
        });
      });
      updateLabel();
      tile.append(thumb, badge);
      grid.append(tile);
      return tile;
    });
    function filterTiles() {
      const key = search.value.trim().toLowerCase();
      for (const tile of tiles) tile.hidden = !searchText.get(tile).includes(key);
      empty.hidden = tiles.some(tile => !tile.hidden);
    }
    search.oninput = filterTiles;
    filterTiles();
    show('edit', panel);
  }

  updateUpload();
  if(mode==='upload') show('upload', upload, send);
  else browse();
  dlg.showModal();
  viewport?.addEventListener('resize', scheduleFit);
  viewport?.addEventListener('scroll', scheduleFit);
  fitSheet();
  if (mode==='upload') pick.focus({preventScroll:true});
}
