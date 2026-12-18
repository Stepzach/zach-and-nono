import { api, setImage, monthNames, dateText } from './api.js?v=23';
import { canonicalCategory, noteCategoryNames } from './categories.js?v=23';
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

export function showManager({ albums, mode='edit', notes=false, noteCategory, photoAlbums=[], notesByPhoto=new Map(), onChange }) {
  if (document.querySelector('#photo-manager[open]')) return;
  const keyFor = name => name.trim().replace(/\s+/g,' ').replace(/’/g,"'").toLowerCase();
  const searchable = value => keyFor(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const names = notes ? noteCategoryNames : [...new Set(albums.map(a => canonicalCategory(a.name)).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'en'));
  const byId = groups => new Map(groups.flatMap(a => a.photos.filter(p => !p.deletedAt).map(p => [p.id, p])));
  const latest = (a,b) => b.year-a.year || b.month-a.month || (b.createdAt || 0)-(a.createdAt || 0);
  const library = [...byId(albums).values()];
  const photos = byId(notes ? photoAlbums : []);
  if (notes) library.sort(latest);
  let pendingPhoto;
  let changed = false;
  let writing = false;
  let preparing = false;
  let closed = false;
  let removed = false;
  let openPicker;
  let cancelPhotos;
  let pickerNumber = 0;

  const dlg = element('dialog');
  dlg.id = 'photo-manager';
  dlg.dataset.mode = notes ? 'edit' : mode;
  if (notes) dlg.classList.add('pm-letters');
  dlg.setAttribute('aria-labelledby', 'pm-title');
  const heading = element('div', 'pm-heading');
  const title = element('h2', '', 'Edit photos');
  title.id = 'pm-title';
  const close = headerButton('Close', dismiss, 'pm-cross', 'M4.5 4.5l15 15m0-15-15 15');

  const body = element('div', 'pm-body');
  const footer = element('div', 'pm-footer');
  const status = element('p', 'pm-status');
  status.setAttribute('role', 'status');
  const actions = element('div', 'pm-actions');
  footer.append(status, actions);
  const dock = element('div', 'pm-footer-dock');
  dock.append(footer);
  dlg.append(heading, body, dock);
  document.body.append(dlg);
  dlg.addEventListener('keydown', event => event.stopPropagation());
  dlg.addEventListener('focusin', closeOtherPicker);
  dlg.addEventListener('click', closeOtherPicker, true);
  function closeOtherPicker(event) {
    if (openPicker && !openPicker.root.contains(event.target)) openPicker.hide();
  }
  dlg.addEventListener('click', event => {
    event.stopPropagation();
    if (event.target !== dlg || writing || preparing || pendingPhoto || cancelPhotos || (notes && body.querySelector('form'))) return;
    const rect = dlg.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dismiss();
  });
  dlg.addEventListener('cancel', event => {
    event.preventDefault();
    if (cancelPhotos) cancelPhotos();
    else dismiss();
  });
  dlg.addEventListener('close', finish, { once: true });

  // The fields follow the visual viewport. In Write and Upload the footer
  // stays at the original screen bottom, behind the on-screen keyboard.
  const viewport = window.visualViewport;
  const touch = window.matchMedia?.('(any-pointer: coarse)');
  let frame, restHeight = 0, lastWidth, covered = 0;
  function fitSheet() {
    frame = null;
    if (closed || !viewport || viewport.scale > 1.01) return;
    const height = Math.round(viewport.height);
    dlg.style.setProperty('--pm-height', height + 'px');
    dlg.style.setProperty('--pm-top', Math.max(0, Math.round(viewport.offsetTop)) + 'px');
    dlg.classList.toggle('pm-short', height < 510);
    const focused = document.activeElement;
    const inField = body.contains(focused) && focused.matches('input,select,textarea');
    if (mode === 'upload') {
      const width = Math.round(viewport.width || window.innerWidth);
      const layoutHeight = Math.max(height, window.innerHeight || 0);
      // Some touch webviews resize the whole layout. Remember the height
      // before typing there, but discard it on rotation or keyboard dismissal.
      const keepHeight = touch?.matches && width === lastWidth &&
        (inField || (covered > 0 && restHeight - height > 90));
      restHeight = keepHeight ? Math.max(restHeight, layoutHeight) : layoutHeight;
      lastWidth = width;
      covered = Math.max(0, restHeight - height);
      dlg.style.setProperty('--pm-covered', covered + 'px');
    }
    if (!inField) return;
    const field = focused.getBoundingClientRect(), bounds = body.getBoundingClientRect();
    if (field.bottom > bounds.bottom - 8) body.scrollTop += field.bottom - bounds.bottom + 8;
    else if (field.top < bounds.top + 8) body.scrollTop -= bounds.top + 8 - field.top;
  }
  function scheduleFit() {
    if (frame == null) frame = requestAnimationFrame(fitSheet);
  }
  function dismiss() {
    if (writing || closed) return;
    if (!dlg.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return finish();
    // Keep the modal in the top layer until it clears the screen. Starting
    // at its current position also handles Close during the opening slide.
    const transform = getComputedStyle(dlg).transform;
    stopEditing();
    dlg.inert = true;
    const exit = dlg.animate([{transform}, {transform:'translateY(100vh)'}], {
      duration:260, easing:'cubic-bezier(.38,0,.4,1)', fill:'forwards'
    });
    exit.onfinish = exit.oncancel = finish;
  }
  function stopEditing() {
    closed = true;
    viewport?.removeEventListener('resize', scheduleFit);
    viewport?.removeEventListener('scroll', scheduleFit);
    if (frame != null) cancelAnimationFrame(frame);
  }
  function finish() {
    if (removed) return;
    removed = true;
    if (!closed) stopEditing();
    if (dlg.open) dlg.close();
    dlg.remove();
    if (pendingPhoto) URL.revokeObjectURL(pendingPhoto.url);
    pendingPhoto = null;
    if (changed) onChange();
  }

  function announce(message = pendingPhoto ? '1 photo ready' : '', error = false) {
    status.classList.toggle('pm-error', error);
    status.textContent = message;
  }

  function busy(value) {
    writing = value;
    close.disabled = value;
    heading.inert = body.inert = actions.inert = value;
    body.setAttribute('aria-busy', String(value));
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

  async function save(path, method, data, onSaved = dismiss) {
    if (writing || closed) return;
    busy(true);
    announce(method === 'POST' && !notes ? 'Uploading…' : 'Saving…');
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
    announce();
    body.replaceChildren(panel);
    body.scrollTop = 0;
    actions.replaceChildren(...buttons);
    footer.hidden = !buttons.length;
    if (notes) title.textContent = name==='upload' ? 'Write a note' : name==='letter' ? 'Edit note' : 'Edit notes';
    else title.textContent = name==='upload' ? 'Upload photo' : 'Edit photos';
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
    const selected = new Set(notes
      ? names.filter(name => name === (item.category ?? item.categories?.[0]))
      : (item.categories ?? [item.category]).map(canonicalCategory).filter(Boolean));
    const root = element('div', 'pm-field pm-categories');
    const label = notes ? 'Category' : 'Categories';
    const header = element('div', 'pm-cat-label', label);
    const count = element('span');
    count.setAttribute('aria-live', 'polite');
    if (!notes) header.append(count);
    const box = element('div', 'pm-cat-box');
    const tags = element('div', 'pm-tags');
    const trigger = button('', () => menu.hidden ? open() : hide(), 'pm-cat-toggle');
    const menu = element('div', 'flyout pm-cat-menu');
    menu.id = 'pm-category-options-' + ++pickerNumber;
    menu.hidden = true;
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', notes ? 'Select one category' : 'Select up to three categories');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', menu.id);
    trigger.append(element('span','chevron'));
    box.append(trigger, tags);
    const options = new Map();
    const create = notes ? null : button('+ New category', () => {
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
    if (create) menu.append(create);
    names.forEach(addOption);
    root.append(header, box, menu);
    if (create) root.append(creator);
    form.append(root);

    function addOption(name) {
      const option = button(name, () => {
        if (notes) {
          selected.clear();
          selected.add(name);
        } else if (selected.has(name)) selected.delete(name);
        else if (selected.size < 3) selected.add(name);
        render();
        if (notes) {
          hide();
          trigger.focus({preventScroll:true});
        }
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
      if (!notes) count.textContent = selected.size ? selected.size + ' of 3' : 'Up to 3';
      trigger.setAttribute('aria-label', selected.size ? label + ', ' + [...selected].join(', ') : 'Choose a category');
      tags.replaceChildren();
      if (!selected.size) tags.append(element('span', 'pm-cat-hint', 'Choose a category'));
      for (const name of selected) {
        if (notes) {
          tags.append(element('span', 'pm-cat-hint', name));
          continue;
        }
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
      if (create) create.disabled = selected.size >= 3;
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
      if (notes ? selected.size !== 1 : selected.size < 1 || selected.size > 3) {
        announce(notes ? 'Choose a category.' : 'Choose one to three categories.', true);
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

  function showUpload() {
    const upload = element('form', 'pm-stack');
    const picker = element('input');
    picker.type = 'file';
    picker.accept = 'image/*';
    picker.hidden = true;
    const pick = button('', () => picker.click(), 'pm-picker');
    const label = element('strong', '', 'Choose a photo');
    const hint = element('span', '', 'Or drop it here');
    pick.append(label, hint);
    upload.append(picker, pick);
    const send = button('Upload photo', () => upload.requestSubmit(), 'pm-primary');
    send.hidden = true;

    picker.onchange = () => {
      prepare(picker.files);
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
      prepare(event.dataTransfer.files);
    };

    async function prepare(files) {
      if (closed || preparing || writing || pendingPhoto || !files.length) return;
      if (files.length !== 1) {
        announce('Choose one photo at a time.', true);
        return;
      }
      const file = files[0];
      preparing = pick.disabled = hint.hidden = true;
      label.textContent = 'Preparing photo…';
      announce();
      try {
        const captured = await captureDate(file).catch(() => null);
        if (closed) return;
        const data = await compressPhoto(file);
        if (closed) return;
        showPreview(file.name, data, captured);
      } catch (error) {
        if (!closed) announce(error.message, true);
      } finally {
        preparing = pick.disabled = hint.hidden = false;
        label.textContent = 'Choose a photo';
      }
    }

    function showPreview(name, data, captured) {
      const card = element('div', 'pm-stack pm-upload-item');
      const summary = element('div', 'pm-row');
      const text = element('div', 'pm-row-text');
      const input = caption();
      input.setAttribute('aria-label', 'Note for ' + name);
      const info = element('span', 'pm-note');
      const kb = Math.ceil((data.full.size + data.thumb.size) / 1000);
      const size = data.width + ' × ' + data.height + ' · ' + kb + ' KB';
      text.append(input, info);
      card.append(summary);
      const read = details(card, captured || {});
      const manual = card.querySelector('.pm-details');
      const automatic = element('input');
      automatic.type = 'checkbox';
      automatic.checked = !!captured;
      if (captured) {
        const useCapture = element('label', 'pm-capture');
        useCapture.append(automatic, element('span', '', 'Use the date saved by the camera'));
        card.insertBefore(useCapture, manual);
      }
      automatic.onchange = () => {
        manual.hidden = automatic.checked;
        for (const field of manual.querySelectorAll('input,select')) field.disabled = automatic.checked;
        info.textContent = automatic.checked ? dateText(captured) + ' · ' + size : size;
      };
      automatic.onchange();

      const url = URL.createObjectURL(data.thumb);
      pendingPhoto = { url, data, captured, automatic, read, input };
      summary.append(image(url, 'Photo preview'), text);
      pick.hidden = true;
      upload.append(card);
      send.hidden = false;
      announce();
    }

    upload.onsubmit = event => {
      event.preventDefault();
      if (writing || preparing || closed || !pendingPhoto) return;
      const { data, captured, automatic, read, input } = pendingPhoto;
      const metadata = read();
      if (!metadata) return;
      const date = automatic.checked ? captured : metadata;
      const form = new FormData();
      for (const key of ['full', 'thumb']) {
        const blob = data[key];
        form.append(key, blob, key + (blob.type === 'image/webp' ? '.webp' : '.jpg'));
      }
      form.append('width', data.width);
      form.append('height', data.height);
      form.append('caption', input.value.trim());
      form.append('year', date.year);
      form.append('month', date.month);
      form.append('category', metadata.category);
      form.append('categories', JSON.stringify(metadata.categories));
      return save('photos', 'POST', form);
    };
    show('upload', upload, send);
    return pick;
  }

  function photoFields(form, item) {
    const wrap = element('div', 'pm-preview-wrap');
    const preview = image(item.src, item.alt || item.category);
    preview.className = 'pm-edit-preview';
    preview.loading = 'eager';
    if (item.width && item.height) {
      wrap.style.setProperty('--pm-ratio', String(item.width/item.height));
      preview.width = item.width;
      preview.height = item.height;
    }
    wrap.append(preview);
    const input = caption(item.caption);
    form.append(wrap, field('Note', input));
    return { preview, readContent: () => ({ caption: input.value.trim() }) };
  }

  function letterPhotos(form, item, restore) {
    if (!photos.size) return () => [];
    const max = 4;
    const field = element('div', 'pm-field pm-attachments');
    const choose = button('', open, 'pm-choose-photos');
    const action = element('span');
    const count = element('span', 'pm-note');
    choose.append(action, count);
    const previews = element('div', 'pm-photo-strip');
    field.append(choose, previews);
    form.append(field);
    let ids = [...new Set(item.photoIds || [])].filter(id => photos.has(id)).slice(0,max);

    function strip(row, selection, remove, fallback) {
      row.replaceChildren();
      selection.forEach((id,i) => {
        const photo = photos.get(id);
        const thumbnail = button('', () => {
          remove(id);
          (row.children[i] || row.children[i-1] || fallback).focus({preventScroll:true});
        }, 'pm-remove-photo');
        thumbnail.setAttribute('aria-label', 'Remove photo ' + (i+1) + ' from note');
        thumbnail.append(image(photo.src, photo.alt || ''));
        row.append(thumbnail);
      });
      row.hidden = !selection.length;
    }
    function render() {
      const label = ids.length ? 'Change photos' : 'Add photos';
      action.textContent = label;
      choose.setAttribute('aria-label', label);
      count.textContent = ids.length ? ids.length + ' of ' + max : 'Up to ' + max;
      strip(previews, ids, id => {
        ids = ids.filter(value => value !== id);
        render();
      }, choose);
    }
    function open() {
      // Work on a copy until Done, keeping all the note's fields intact.
      const scroll = body.scrollTop;
      const selection = [...ids];
      const panel = element('div', 'pm-stack pm-photo-library');
      const search = element('input');
      search.type = 'search';
      search.placeholder = 'Search photos, albums or dates';
      search.setAttribute('aria-label', search.placeholder);
      const grid = element('div', 'pm-grid');
      const empty = element('p','pm-note','No photos found.');
      const tray = element('div','pm-photo-strip');
      const selectedCount = element('span','pm-photo-count');
      selectedCount.setAttribute('aria-live','polite');
      const hint = element('span','pm-note','Up to ' + max + ' photos');
      const done = button('Done', () => {
        ids = selection;
        render();
        back();
      }, 'pm-primary');
      function back() {
        cancelPhotos = null;
        selectedCount.remove();
        dlg.classList.remove('pm-choosing');
        restore();
        body.scrollTop = scroll;
        choose.focus({preventScroll:true});
      }
      function toggle(id) {
        const index = selection.indexOf(id);
        if (index !== -1) selection.splice(index,1);
        else if (selection.length < max) selection.push(id);
        update();
      }
      const tiles = [...photos.values()].sort(latest).map((photo,i) => {
        const label = [photo.alt || 'Photo ' + (i+1), ...(photo.categories || [photo.category]), dateText(photo)].join(', ');
        const tile = button('', () => toggle(photo.id));
        tile.append(image(photo.src,label));
        grid.append(tile);
        return {tile,id:photo.id, keywords:searchable([label,photo.caption,photo.source,photo.title].join(' '))};
      });
      function update() {
        for (const {tile,id} of tiles) {
          const order = selection.indexOf(id) + 1;
          tile.setAttribute('aria-pressed',String(order > 0));
          tile.dataset.order = String(order);
          tile.disabled = !order && selection.length === max;
        }
        strip(tray, selection, toggle, done);
        hint.hidden = !!selection.length;
        selectedCount.textContent = selection.length + '/' + max;
      }
      search.oninput = () => {
        const words = searchable(search.value).split(' ');
        for (const {tile,keywords} of tiles) tile.hidden = !words.every(word => keywords.includes(word));
        empty.hidden = tiles.some(({tile}) => !tile.hidden);
        body.scrollTop = 0;
      };
      panel.append(search,grid,empty);
      cancelPhotos = back;
      dlg.classList.add('pm-choosing');
      show('photos', panel, hint, tray, done);
      title.textContent = 'Choose photos';
      title.append(selectedCount);
      const cancel = headerButton('Cancel',back,'pm-cross','M4.5 4.5l15 15m0-15-15 15');
      heading.replaceChildren(title,cancel);
      search.oninput();
      update();
      cancel.focus({preventScroll:true});
    }
    render();
    return () => [...ids];
  }

  function letterFields(form, item, restore) {
    const subject = element('input');
    subject.type = 'text';
    subject.maxLength = 100;
    subject.value = item.title || '';
    const text = element('textarea');
    text.maxLength = 12000;
    text.value = item.text || '';
    text.required = true;
    text.placeholder = 'Write your note…';
    form.append(field('Title (optional)', subject), field('Note', text));
    const readPhotos = letterPhotos(form,item,restore);
    function readContent() {
      if (!text.value.trim()) {
        announce('Write a note before saving.', true);
        text.focus();
        return null;
      }
      return { title: subject.value.trim(), text: text.value.trim(), photoIds:readPhotos() };
    }
    return { readContent };
  }

  function letterSummary(item) {
    const summary = element('span', 'pm-letter-summary');
    if (item.title) summary.append(element('strong', '', item.title));
    const text = item.text.replace(/\s+/g, ' ').trim();
    summary.append(element('span', 'pm-letter-excerpt', text.length > 180 ? text.slice(0, 180) + '…' : text));
    summary.append(element('span', 'pm-letter-meta', [...(item.categories || [item.category]), dateText(item)].join(' · ')));
    return summary;
  }

  function edit(item, goBack) {
    const form = element('form', 'pm-stack pm-edit');
    const { preview, readContent } = notes ? letterFields(form, item, showForm) : photoFields(form, item);
    const read = details(form, item);
    const path = goBack ? (notes ? 'notes/' : 'photos/') + encodeURIComponent(item.id) : 'notes';
    const submit = button('Save', () => form.requestSubmit(), 'pm-primary');
    form.onsubmit = event => {
      event.preventDefault();
      const content = readContent();
      if (!content) return;
      const metadata = read();
      if (!metadata) return;
      const updates = { ...metadata, ...content };
      if (!goBack) return save(path, 'POST', updates);
      return save(path, 'PATCH', updates, () => {
        Object.assign(item, updates);
        goBack();
      });
    };
    if (!goBack) return showForm();
    const back = headerButton(notes ? 'All notes' : 'All photos', goBack, 'pm-back', 'M20 12H4m7-7-7 7 7 7');
    const erase = button('Delete', () => {
      const confirmation = element('div', 'pm-stack');
      confirmation.append(notes ? letterSummary(item) : preview, element('h3', '', notes ? 'Delete this note?' : 'Delete this photo?'),
        element('p', 'pm-note', 'This removes it from the gallery for everyone. You can’t undo this.'));
      const cancel = button('Cancel', () => {
        if (preview) form.querySelector('.pm-preview-wrap').append(preview);
        showForm();
        erase.focus();
      }, 'pm-link');
      show(notes ? 'letter' : 'edit', confirmation, cancel, button('Delete', () => save(path, 'DELETE'), 'pm-primary pm-danger'));
      cancel.focus();
    }, 'pm-delete');
    function showForm() {
      if (!goBack) return show('upload', form, submit);
      show(notes ? 'letter' : 'edit', form, erase, submit);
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
    const grid = element('div', notes ? 'pm-letter-list' : 'pm-grid');
    const empty = element('p', 'pm-note', notes ? 'No notes found.' : 'No photos found.');
    panel.append(search, grid, empty);
    const searchText = new Map();
    const tiles = library.map((item, i) => {
      // Keep the open editor current without rebuilding the gallery behind it.
      const p = { ...item };
      function updateLabel() {
        const tags = [...(p.categories || [p.category]), dateText(p)];
        if (notes) {
          tile.replaceChildren(letterSummary(p));
          searchText.set(tile, searchable([p.title, p.text, ...tags].join(' ')));
          return;
        }
        const thumb = tile.querySelector('img');
        const badge = tile.querySelector('.note-badge');
        const details = [p.alt || 'Photo ' + (i + 1), ...tags];
        badge.hidden = !notesByPhoto.has(p.id);
        searchText.set(tile, searchable([...details, p.caption].join(' ')));
        if (!badge.hidden) details.push('Used in a note');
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
          // The updated item may no longer match the current search.
          const target = tile.hidden ? tiles.find((t,j) => j > i && !t.hidden) || tiles.findLast(t => !t.hidden) : tile;
          (target || close).focus({preventScroll:true});
        });
      });
      if (!notes) {
        const badge = element('span', 'note-badge');
        badge.setAttribute('aria-hidden', 'true');
        tile.append(image(p.src), badge);
      }
      updateLabel();
      grid.append(tile);
      return tile;
    });
    function filterTiles() {
      const key = searchable(search.value);
      for (const tile of tiles) tile.hidden = !searchText.get(tile).includes(key);
      empty.hidden = tiles.some(tile => !tile.hidden);
    }
    search.oninput = filterTiles;
    filterTiles();
    show('edit', panel);
  }

  let pick;
  if (mode === 'edit') browse();
  else if (notes) {
    const now = new Date();
    edit({category:noteCategory, month:now.getMonth() + 1, year:now.getFullYear()});
  } else pick = showUpload();
  dlg.showModal();
  if (mode === 'upload') body.addEventListener('focusin', scheduleFit);
  viewport?.addEventListener('resize', scheduleFit);
  viewport?.addEventListener('scroll', scheduleFit);
  fitSheet();
  pick?.focus({preventScroll:true});
}
