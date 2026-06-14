/**
 * Entry point for glossary.html — every concept from every ready week in one
 * searchable/filterable grid. Deep-link: glossary.html#s3 opens & scrolls to it.
 */

import { loadIndex, loadAllConcepts } from './data-loader.js';
import { cloneConceptCard, CATEGORY_LABEL } from './render.js';
import { buildTermIndex, initTermPopover } from './terms.js';

const state = {
    concepts: [],
    index: null,
    search: '',
    category: 'all',
    week: 'all',
};

async function main() {
    try {
        state.index = await loadIndex();
        state.concepts = await loadAllConcepts(state.index);
        state.termIndex = buildTermIndex(state.concepts);
        initTermPopover();
    } catch (err) {
        console.error(err);
        showEmpty('לא הצלחנו לטעון את המושגים. בדוק שהשרת פעיל.');
        return;
    }

    buildCategoryChips();
    buildWeekChips();
    wireSearch();
    render();

    // Deep-link: open & scroll to the targeted concept once it exists in the DOM.
    if (location.hash) focusHash(location.hash.slice(1));
    window.addEventListener('hashchange', () => focusHash(location.hash.slice(1)));
}

function matches(concept) {
    if (state.category !== 'all' && concept.category !== state.category) return false;
    if (state.week !== 'all' && concept._week.id !== state.week) return false;
    if (state.search) {
        const q = state.search.toLowerCase();
        const hay = [
            concept.term_he,
            concept.term_en,
            concept.short_explanation,
            concept.everyday_example,
        ].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
    }
    return true;
}

function render() {
    const grid = document.getElementById('glossary-grid');
    const tmpl = document.getElementById('concept-card-template');
    const visible = state.concepts.filter(matches);

    grid.replaceChildren();

    const counter = document.getElementById('result-count');
    counter.textContent = `${visible.length} מתוך ${state.concepts.length} מושגים`;

    if (visible.length === 0) {
        const div = document.createElement('div');
        div.className = 'loading-placeholder';
        div.textContent = 'לא נמצאו מושגים שתואמים לחיפוש.';
        grid.appendChild(div);
        return;
    }

    visible.forEach((concept, i) => {
        grid.appendChild(cloneConceptCard(tmpl, concept, {
            delayIndex: i,
            relatedHref: (id) => `#${id}`,
            termIndex: state.termIndex,
        }));
    });
}

function buildCategoryChips() {
    const wrap = document.getElementById('category-filters');
    const cats = ['all', ...new Set(state.concepts.map((c) => c.category))];
    cats.forEach((cat) => {
        const btn = document.createElement('button');
        btn.className = 'chip' + (cat === 'all' ? ' is-active' : '');
        btn.textContent = cat === 'all' ? 'כל הקטגוריות' : (CATEGORY_LABEL[cat] ?? cat);
        btn.dataset.value = cat;
        btn.addEventListener('click', () => {
            state.category = cat;
            setActive(wrap, btn);
            render();
        });
        wrap.appendChild(btn);
    });
}

function buildWeekChips() {
    const wrap = document.getElementById('week-filters');
    const weeks = (state.index.weeks ?? []).filter((w) => w.status === 'ready');

    const allBtn = document.createElement('button');
    allBtn.className = 'chip is-active';
    allBtn.textContent = 'כל השבועות';
    allBtn.dataset.value = 'all';
    allBtn.addEventListener('click', () => { state.week = 'all'; setActive(wrap, allBtn); render(); });
    wrap.appendChild(allBtn);

    weeks.forEach((w) => {
        const btn = document.createElement('button');
        btn.className = 'chip';
        btn.textContent = `שבוע ${w.number}`;
        btn.dataset.value = w.id;
        btn.addEventListener('click', () => { state.week = w.id; setActive(wrap, btn); render(); });
        wrap.appendChild(btn);
    });
}

function setActive(wrap, activeBtn) {
    wrap.querySelectorAll('.chip').forEach((b) => b.classList.remove('is-active'));
    activeBtn.classList.add('is-active');
}

function wireSearch() {
    const input = document.querySelector('[data-role="search"]');
    input?.addEventListener('input', (e) => {
        state.search = e.target.value.trim();
        render();
    });
}

/** Reset filters if needed so the target is visible, then open + scroll to it. */
function focusHash(id) {
    if (!id) return;
    const concept = state.concepts.find((c) => c.id === id);
    if (!concept) return;

    // Clear filters that would hide the target.
    if (!matches(concept)) {
        state.search = '';
        state.category = 'all';
        state.week = 'all';
        const searchInput = document.querySelector('[data-role="search"]');
        if (searchInput) searchInput.value = '';
        document.querySelectorAll('#category-filters .chip, #week-filters .chip').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.value === 'all');
        });
        render();
    }

    const card = document.getElementById(id);
    if (card) {
        const details = card.querySelector('.concept-details');
        if (details && !details.hidden) details.open = true;
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

function showEmpty(msg) {
    const grid = document.getElementById('glossary-grid');
    if (!grid) return;
    const div = document.createElement('div');
    div.className = 'loading-placeholder';
    div.textContent = msg;
    grid.replaceChildren(div);
}

main();
