import { setImage, monthNames as MONTHS } from './api.js?v=5';

const LIMIT = 200;

function imageNumber(photo) {
  return /IMG[_ -]?(\d+)/i.exec([photo.source, photo.alt, photo.src].join(' '))?.[1];
}

export function datesPanel({ library, show, save, announce, button, element }) {
  const panel = element('form', 'pm-stack dates-panel');
  const selected = new Set();
  const sections = new Map();
  let range = false;
  let start = null;
  let anchor = null;

  const filters = element('div', 'dates-filters');
  const category = element('select');
  category.setAttribute('aria-label', 'Filter photos by category');
  category.add(new Option('All categories', ''));
  const categories = [...new Set(library.map(p => p.category).filter(Boolean))];
  categories.sort((a, b) => a.localeCompare(b, 'en'));
  for (const name of categories) category.add(new Option(name, name));
  const hint = element('p', 'pm-note', 'Pick photos to give them the same month and year.');
  filters.append(hint, category);

  const tools = element('div', 'dates-tools');
  const month = element('select');
  month.required = true;
  month.setAttribute('aria-label', 'Month');
  month.add(new Option('Month', ''));
  MONTHS.forEach((name, i) => month.add(new Option(name, String(i + 1))));
  const year = element('input');
  year.setAttribute('aria-label', 'Year');
  year.type = 'text';
  year.inputMode = 'numeric';
  year.required = true;
  year.pattern = '[1-9][0-9]{3}';
  year.maxLength = 4;
  year.value = '2026';
  const rangeButton = button('Select range', () => {
    resetRange(!range);
    refresh();
  }, 'pm-link dates-range');
  tools.append(month, year, rangeButton);
  panel.append(filters, tools);

  const clear = button('Clear', () => {
    selected.clear();
    resetRange();
    refresh();
  }, 'pm-link');
  const apply = button('Set date', () => panel.requestSubmit(), 'pm-primary');
  panel.addEventListener('submit', event => {
    event.preventDefault();
    if (!selected.size || range) return;
    save('dates', 'PATCH', { ids: [...selected], month: Number(month.value), year: Number(year.value) });
  });

  function resetRange(active = false) {
    if (start) start.tile.removeAttribute('data-start');
    start = anchor = null;
    range = active;
    rangeButton.textContent = range ? 'Cancel range' : 'Select range';
    rangeButton.setAttribute('aria-pressed', String(range));
  }

  function refresh(error) {
    let hidden = 0;
    for (const section of sections.values()) {
      let count = 0;
      for (const { photo, tile } of section.rows) {
        const chosen = selected.has(photo.id);
        tile.setAttribute('aria-pressed', String(chosen));
        tile.hidden = !!category.value && category.value !== photo.category;
        if (!tile.hidden) count++;
        else if (chosen) hidden++;
      }
      section.node.hidden = !count;
      section.total.textContent = String(count);
    }
    clear.disabled = !selected.size && !range;
    apply.disabled = !selected.size || range;
    const summary = selected.size + ' selected' + (hidden ? ' · ' + hidden + ' outside this category' : '');
    if (error) announce(summary + '. ' + error, true);
    else if (range) announce(summary + ' · ' + (start ? 'Pick the last photo in this group.' : 'Pick the first photo.'));
    else announce(summary);
  }

  function choose(row, shift) {
    if (range && !start) {
      start = row;
      row.tile.setAttribute('data-start', '');
      refresh();
      return;
    }
    const first = start || (shift && anchor);
    if (first && first.section !== row.section) {
      refresh('Choose photos in the same group for a range.');
      return;
    }
    if (first) {
      const visible = row.section.rows.filter(r => !r.tile.hidden);
      const a = visible.indexOf(first);
      const b = visible.indexOf(row);
      const ids = visible.slice(Math.min(a, b), Math.max(a, b) + 1).map(r => r.photo.id);
      const next = new Set([...selected, ...ids]);
      resetRange();
      if (next.size > LIMIT) {
        refresh('Pick up to ' + LIMIT + ' photos at once.');
        return;
      }
      for (const id of ids) selected.add(id);
    } else if (selected.has(row.photo.id)) {
      selected.delete(row.photo.id);
    } else if (selected.size === LIMIT) {
      refresh('Pick up to ' + LIMIT + ' photos at once.');
      return;
    } else {
      selected.add(row.photo.id);
    }
    anchor = selected.has(row.photo.id) ? row : null;
    refresh();
  }

  const rows = library.map(photo => ({
    photo, number: imageNumber(photo), dated: !!MONTHS[photo.month - 1]
  }));
  rows.sort((a, b) => Number(a.dated) - Number(b.dated) || b.photo.year - a.photo.year ||
    Number(a.number ?? Infinity) - Number(b.number ?? Infinity));
  for (const row of rows) {
    const { photo, number, dated } = row;
    const label = (dated ? 'Already dated' : 'Missing month') + ' · ' + photo.year;
    if (!sections.has(label)) {
      const node = element('section', 'dates-section');
      const heading = element('h3', '', label);
      const total = element('span');
      const grid = element('div', 'pm-grid');
      heading.append(total);
      node.append(heading, grid);
      panel.append(node);
      sections.set(label, { node, total, grid, rows: [] });
    }
    row.section = sections.get(label);
    row.section.rows.push(row);
    const name = number ? 'IMG_' + number : '';
    const date = dated ? MONTHS[photo.month - 1] + ' ' + photo.year : photo.year;
    const description = [photo.caption || photo.alt || name || 'Photo ' + row.section.rows.length,
      photo.category, date].filter(Boolean).join(', ');
    const tile = button('', event => choose(row, event.shiftKey));
    tile.title = description;
    tile.setAttribute('aria-label', description);
    const image = element('img');
    image.loading = 'lazy';
    image.decoding = 'async';
    image.alt = '';
    setImage(image, photo.src);
    tile.append(image);
    if (dated || name) tile.append(element('span', '', dated ? MONTHS[photo.month - 1].slice(0, 3) : name));
    row.tile = tile;
    row.section.grid.append(tile);
  }

  category.addEventListener('change', () => {
    resetRange();
    refresh();
  });
  show('dates', panel, clear, apply);
  resetRange();
  refresh();
  if (!library.length) announce('No photos yet.');
}
