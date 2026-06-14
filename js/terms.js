/**
 * Inline term/acronym helper. Builds a global index of technical acronyms
 * (S3, EC2, VPC, NACL, IAM, KMS, ...) from every concept's English term, then
 * highlights those tokens anywhere they appear in body text and shows a popover
 * with the Hebrew name, the English expansion (what the acronym stands for),
 * a short explanation, and a link to the full glossary entry.
 */

const STOP = new Set(['AWS', 'HTTP', 'HTTPS', 'TCP', 'UDP', 'IP', 'OS', 'SQL', 'URL', 'ICMP', 'SSL', 'TLS', 'SYN', 'ID', 'CPU', 'RAM', 'GB', 'TB', 'NFS', 'SMB']);

function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

/** Pull acronym-like tokens (digit+letter, or 2+ uppercase) out of an English term. */
function extractTokens(en) {
    const out = new Set();
    for (const t of (en.match(/[A-Za-z][A-Za-z0-9]*/g) || [])) {
        if (t.length < 2 || STOP.has(t)) continue;
        const upper = (t.match(/[A-Z]/g) || []).length;
        const hasDigit = /\d/.test(t);
        if ((hasDigit && /[A-Za-z]/.test(t)) || upper >= 2) out.add(t);
    }
    return out;
}

/**
 * Build the term index from all concepts.
 * @returns {{ map: Map<string,object>, regex: RegExp|null }}
 */
export function buildTermIndex(concepts) {
    const map = new Map();
    for (const c of concepts) {
        const en = c.term_en || '';
        const entry = { he: c.term_he || '', en, short: c.short_explanation || '', id: c.id };
        for (const tok of extractTokens(en)) {
            if (!map.has(tok)) map.set(tok, { token: tok, ...entry });
        }
    }
    const tokens = [...map.keys()].sort((a, b) => b.length - a.length).map(escapeRegex);
    const regex = tokens.length
        ? new RegExp(`(?<![A-Za-z0-9])(${tokens.join('|')})(?![A-Za-z0-9])`, 'g')
        : null;
    return { map, regex };
}

/**
 * Set element text, highlighting any known terms as interactive <button.term>.
 * Falls back to plain textContent when no index/regex is available.
 */
export function setText(el, text, termIndex) {
    el.replaceChildren();
    const str = text == null ? '' : String(text);
    if (!termIndex || !termIndex.regex || !str) { el.textContent = str; return; }

    const { regex, map } = termIndex;
    regex.lastIndex = 0;
    let last = 0, m;
    while ((m = regex.exec(str)) !== null) {
        const tok = m[1];
        if (m.index > last) el.appendChild(document.createTextNode(str.slice(last, m.index)));
        const info = map.get(tok);
        el.appendChild(info ? makeTermButton(tok, info) : document.createTextNode(tok));
        last = m.index + tok.length;
    }
    if (last < str.length) el.appendChild(document.createTextNode(str.slice(last)));
}

function makeTermButton(tok, info) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'term';
    b.textContent = tok;
    b.dataset.he = info.he;
    b.dataset.en = info.en;
    b.dataset.short = info.short;
    b.dataset.cid = info.id;
    b.title = info.en ? `${info.he} (${info.en})` : info.he;
    b.setAttribute('aria-label', `הסבר על ${tok}`);
    return b;
}

/* =============== shared popover =============== */
let pop = null, pinned = false, hideTimer = null;

export function initTermPopover() {
    if (pop) return;
    pop = document.createElement('div');
    pop.className = 'term-popover';
    pop.hidden = true;
    pop.setAttribute('role', 'dialog');
    pop.dir = 'rtl';
    const he = document.createElement('div'); he.className = 'tp-he';
    const en = document.createElement('div'); en.className = 'tp-en';
    const short = document.createElement('p'); short.className = 'tp-short';
    const link = document.createElement('a'); link.className = 'tp-link'; link.textContent = 'למושג המלא במילון';
    pop.append(he, en, short, link);
    document.body.appendChild(pop);

    document.addEventListener('click', (e) => {
        const term = e.target.closest('.term');
        if (term) { e.preventDefault(); e.stopPropagation(); openPop(term, true); }
        else if (!e.target.closest('.term-popover')) closePop();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
    document.addEventListener('mouseover', (e) => {
        const term = e.target.closest('.term');
        if (term) { clearTimeout(hideTimer); if (!pinned) openPop(term, false); }
    });
    document.addEventListener('mouseout', (e) => {
        if (e.target.closest('.term') && !pinned) hideTimer = setTimeout(closePop, 180);
    });
    pop.addEventListener('mouseenter', () => clearTimeout(hideTimer));
    pop.addEventListener('mouseleave', () => { if (!pinned) hideTimer = setTimeout(closePop, 180); });
    window.addEventListener('scroll', () => { if (!pinned) closePop(); }, true);
}

function openPop(term, pin) {
    if (!pop) return;
    if (pin) pinned = true;
    clearTimeout(hideTimer);
    pop.querySelector('.tp-he').textContent = term.dataset.he || term.textContent;
    const enEl = pop.querySelector('.tp-en');
    enEl.textContent = term.dataset.en || '';
    enEl.hidden = !term.dataset.en;
    const shortEl = pop.querySelector('.tp-short');
    shortEl.textContent = term.dataset.short || '';
    shortEl.hidden = !term.dataset.short;
    const link = pop.querySelector('.tp-link');
    if (term.dataset.cid) {
        const onGlossary = location.pathname.endsWith('glossary.html');
        link.href = onGlossary ? `#${term.dataset.cid}` : `glossary.html#${term.dataset.cid}`;
        link.hidden = false;
    } else link.hidden = true;
    position(term);
    pop.hidden = false;
}

function position(term) {
    const r = term.getBoundingClientRect();
    pop.style.visibility = 'hidden';
    pop.hidden = false;
    const pr = pop.getBoundingClientRect();
    let top = r.bottom + 8 + window.scrollY;
    if (r.bottom + 8 + pr.height > window.innerHeight && r.top - pr.height - 8 > 0) {
        top = r.top + window.scrollY - pr.height - 8;
    }
    let left = r.left + window.scrollX + r.width / 2 - pr.width / 2;
    left = Math.max(8 + window.scrollX, Math.min(left, window.scrollX + document.documentElement.clientWidth - pr.width - 8));
    pop.style.top = `${top}px`;
    pop.style.left = `${left}px`;
    pop.style.visibility = '';
}

function closePop() { if (pop) { pop.hidden = true; pinned = false; } }
