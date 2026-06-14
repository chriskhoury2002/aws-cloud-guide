/**
 * Shared rendering helpers.
 * cloneConceptCard() is the single place a concept becomes DOM: clone a
 * <template>, then fill via textContent / setText (XSS-safe). When a termIndex
 * is supplied, body text gets inline acronym highlighting.
 */

import { setText } from './terms.js';

export const CATEGORY_LABEL = {
    core: 'יסוד',
    compute: 'מחשוב',
    storage: 'אחסון',
    database: 'בסיסי נתונים',
    networking: 'רשתות',
    security: 'אבטחה',
    monitoring: 'ניטור',
};

/** Apply a category palette as inline CSS variables on an element. */
export function applyCategoryTheme(element, category, indexData) {
    const theme = indexData?.themes?.[category];
    if (!theme) return;
    const style = element.style;
    if (theme.primary) style.setProperty('--color-primary', theme.primary);
    if (theme.secondary) style.setProperty('--color-secondary', theme.secondary);
    if (theme.accent) style.setProperty('--color-accent', theme.accent);
    if (theme.glowA) style.setProperty('--color-glow-a', theme.glowA);
    if (theme.glowB) style.setProperty('--color-glow-b', theme.glowB);
}

/**
 * Build one concept card from <template id="concept-card-template">.
 * @param {HTMLTemplateElement} tmpl
 * @param {object} concept   category-resolved concept record
 * @param {object} opts  { relatedHref?, delayIndex?, termIndex? }
 * @returns {HTMLElement}
 */
export function cloneConceptCard(tmpl, concept, opts = {}) {
    const relatedHref = opts.relatedHref ?? ((id) => `glossary.html#${id}`);
    const ti = opts.termIndex;
    const card = tmpl.content.firstElementChild.cloneNode(true);

    if (concept.id) card.id = concept.id;
    if (typeof opts.delayIndex === 'number') {
        card.classList.add(`d${Math.min(8, (opts.delayIndex % 8) + 1)}`);
    }

    card.querySelector('.concept-term-he').textContent = concept.term_he ?? '';
    const enEl = card.querySelector('.concept-term-en');
    enEl.textContent = concept.term_en ?? '';
    if (!concept.term_en) enEl.hidden = true;

    const badge = card.querySelector('.concept-badge');
    badge.textContent = CATEGORY_LABEL[concept.category] ?? '';
    if (!CATEGORY_LABEL[concept.category]) badge.hidden = true;

    setText(card.querySelector('.concept-short'), concept.short_explanation, ti);
    setText(card.querySelector('.concept-example-text'), concept.everyday_example, ti);

    renderFacts(card.querySelector('.concept-facts'), concept, ti);

    const details = card.querySelector('.concept-details');
    const hasDetails = concept.details && (Array.isArray(concept.details) ? concept.details.length : true);
    const hasSource = typeof concept.source_slide === 'string' && concept.source_slide.trim() !== '';
    const hasRelated = Array.isArray(concept.related) && concept.related.length > 0;

    if (!hasDetails && !hasSource && !hasRelated) {
        details.hidden = true;
    } else {
        renderDetailsBody(card.querySelector('.concept-details-body'), concept.details, ti);
        const sourceEl = card.querySelector('.concept-source');
        if (hasSource) sourceEl.textContent = `מקור: ${concept.source_slide}`;
        else sourceEl.hidden = true;

        const relatedWrap = card.querySelector('.concept-related');
        if (hasRelated) {
            const label = document.createElement('span');
            label.className = 'concept-related-label';
            label.textContent = 'מושגים קשורים';
            relatedWrap.appendChild(label);
            const chips = document.createElement('div');
            chips.className = 'chips';
            concept.related.forEach((rid) => {
                const a = document.createElement('a');
                a.className = 'chip';
                a.href = relatedHref(rid);
                a.textContent = rid;
                chips.appendChild(a);
            });
            relatedWrap.appendChild(chips);
        } else {
            relatedWrap.hidden = true;
        }
    }

    return card;
}

/** Build the pros/cons/use_cases/differences blocks into the facts container. */
function renderFacts(container, concept, ti) {
    if (!container) return;
    const pros = arr(concept.pros);
    const cons = arr(concept.cons);
    const useCases = arr(concept.use_cases);
    const diffs = arr(concept.differences);

    if (pros.length || cons.length) {
        const duo = document.createElement('div');
        duo.className = 'fact-duo';
        if (pros.length) duo.appendChild(factBlock('fact-pros', 'יתרונות', pros, ti));
        if (cons.length) duo.appendChild(factBlock('fact-cons', 'חסרונות', cons, ti));
        container.appendChild(duo);
    }
    if (useCases.length) container.appendChild(factBlock('fact-use', 'מתי משתמשים', useCases, ti));
    if (diffs.length) container.appendChild(factBlock('fact-diff', 'במה שונה', diffs, ti));
}

function factBlock(cls, label, items, ti) {
    const block = document.createElement('div');
    block.className = `fact-block ${cls}`;
    const lab = document.createElement('span');
    lab.className = 'fact-label';
    lab.textContent = label;
    block.appendChild(lab);
    const ul = document.createElement('ul');
    ul.className = 'fact-list';
    items.forEach((it) => {
        const li = document.createElement('li');
        setText(li, String(it), ti);
        ul.appendChild(li);
    });
    block.appendChild(ul);
    return block;
}

function arr(v) {
    if (!Array.isArray(v)) return [];
    return v.filter((x) => typeof x === 'string' && x.trim() !== '');
}

/** Fill a container with the "full details" body (string | array of string|{list}). */
function renderDetailsBody(container, details, ti) {
    if (!details) return;
    const blocks = Array.isArray(details) ? details : [details];
    blocks.forEach((block) => {
        if (typeof block === 'string') {
            const p = document.createElement('p');
            setText(p, block, ti);
            container.appendChild(p);
        } else if (block && Array.isArray(block.list)) {
            const ul = document.createElement('ul');
            block.list.forEach((item) => {
                const li = document.createElement('li');
                setText(li, item, ti);
                ul.appendChild(li);
            });
            container.appendChild(ul);
        }
    });
}
