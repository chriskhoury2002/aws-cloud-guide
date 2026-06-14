/**
 * Entry point for index.html — the home grid of week cards.
 */

import { loadIndex } from './data-loader.js';
import { applyCategoryTheme, CATEGORY_LABEL } from './render.js';

async function main() {
    let index;
    try {
        index = await loadIndex();
    } catch (err) {
        console.error(err);
        showEmpty('לא הצלחנו לטעון את רשימת השבועות. בדוק שהשרת פעיל ושקובץ data/index.json תקין.');
        return;
    }
    fillHeroStats(index);
    renderWeeks(index);
}

/** Fill the hero counters from the registry (ready weeks only). */
function fillHeroStats(index) {
    const ready = (index.weeks ?? []).filter((w) => w.status === 'ready');
    const concepts = ready.reduce((sum, w) => sum + (w.conceptCount ?? 0), 0);
    const categories = new Set(ready.map((w) => w.category)).size;
    const set = (name, val) => {
        const el = document.querySelector(`[data-stat="${name}"]`);
        if (el) el.textContent = String(val);
    };
    set('weeks', ready.length);
    set('concepts', concepts);
    set('categories', categories);
}

function renderWeeks(index) {
    const grid = document.getElementById('week-grid');
    grid.innerHTML = '';
    const tmpl = document.getElementById('week-card-template');
    const weeks = index.weeks ?? [];

    weeks.forEach((week, i) => {
        const isPending = week.status !== 'ready';
        const el = tmpl.content.firstElementChild.cloneNode(true);

        el.classList.add('reveal', `d${Math.min(8, (i % 8) + 1)}`);
        if (isPending) el.classList.add('is-pending');
        applyCategoryTheme(el, week.category, index);

        el.querySelector('.week-number').textContent = `שבוע ${week.number}`;
        el.querySelector('.week-category').textContent = CATEGORY_LABEL[week.category] ?? '';
        el.querySelector('.week-title-he').textContent = week.titleHe ?? '';
        el.querySelector('.week-title-en').textContent = week.titleEn ?? '';

        const countEl = el.querySelector('.week-count');
        if (isPending) {
            countEl.textContent = 'תוכן יתווסף בקרוב';
        } else {
            const strong = document.createElement('strong');
            strong.textContent = String(week.conceptCount ?? '?');
            countEl.replaceChildren(strong, document.createTextNode(' מושגים'));
        }

        if (isPending) {
            el.removeAttribute('href');
            el.setAttribute('aria-disabled', 'true');
        } else {
            const slug = week.id.replace(/^week-/, '');
            el.setAttribute('href', `week.html?w=${encodeURIComponent(slug)}`);
        }

        grid.appendChild(el);
    });
}

function showEmpty(msg) {
    const grid = document.getElementById('week-grid');
    if (!grid) return;
    const div = document.createElement('div');
    div.className = 'loading-placeholder';
    div.textContent = msg;
    grid.replaceChildren(div);
}

main();
