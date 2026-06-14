/**
 * Load and validate the guide's JSON data.
 * Mirrors cyber-quiz's quiz-loader: strict on structure, forgiving on content.
 * A concept missing required fields is dropped with a console.warn, but the
 * week still loads as long as the file itself is valid JSON.
 */

/** Fetch the top-level week registry. */
export async function loadIndex() {
    const res = await fetch('data/index.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Failed to load index.json: ${res.status}`);
    return res.json();
}

/** Fetch and normalize a single week file. */
export async function loadWeek(file) {
    const res = await fetch(file, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Failed to load ${file}: ${res.status}`);
    const week = await res.json();
    return normalizeWeek(week, file);
}

/**
 * Load every "ready" week and flatten all concepts into one array.
 * Each concept is tagged with `_week` (registry meta) and `_section`.
 * Used by the glossary.
 */
export async function loadAllConcepts(index) {
    const idx = index ?? await loadIndex();
    const readyWeeks = (idx.weeks ?? []).filter((w) => w.status === 'ready');

    const loaded = await Promise.all(readyWeeks.map(async (w) => {
        try {
            return { meta: w, data: await loadWeek(w.file) };
        } catch (err) {
            console.warn(`[loader] could not load ${w.file}:`, err);
            return null;
        }
    }));

    const concepts = [];
    for (const entry of loaded) {
        if (!entry) continue;
        for (const section of entry.data.sections) {
            for (const c of section.concepts) {
                // category defaults to the week's category when a concept omits it
                concepts.push({
                    ...c,
                    category: c.category ?? entry.meta.category,
                    _week: entry.meta,
                    _section: { id: section.id, titleHe: section.titleHe },
                });
            }
        }
    }
    return concepts;
}

/**
 * Fetch a week's quiz file (data/weeks/week-XX.quiz.json). Returns null if the
 * file is missing or invalid, so the week page simply shows no quiz.
 * Keeps only well-formed questions (4 options + a valid answer index).
 */
export async function loadQuiz(file) {
    let res;
    try {
        res = await fetch(file, { cache: 'no-cache' });
    } catch {
        return null;
    }
    if (!res.ok) return null;

    let data;
    try { data = await res.json(); } catch { return null; }
    if (!data || !Array.isArray(data.questions)) return null;

    const questions = data.questions.filter((q) =>
        q && typeof q.q === 'string' && q.q.trim() !== ''
        && Array.isArray(q.options) && q.options.length === 4
        && q.options.every((o) => typeof o === 'string' && o.trim() !== '')
        && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4
    );
    if (questions.length === 0) return null;
    return { ...data, questions };
}

/* =============== validation =============== */

function normalizeWeek(week, file) {
    if (!week || typeof week !== 'object') throw new Error(`${file}: not an object`);
    if (!Array.isArray(week.sections)) throw new Error(`${file}: sections is not an array`);

    const errors = [];
    const sections = [];
    let total = 0;

    week.sections.forEach((section, si) => {
        if (!section || !Array.isArray(section.concepts)) {
            errors.push(`section[${si}] has no concepts array`);
            return;
        }
        const concepts = [];
        section.concepts.forEach((c, ci) => {
            const issues = validateConcept(c);
            if (issues.length === 0) {
                concepts.push(c);
                total++;
            } else {
                errors.push(`section "${section.id ?? si}" concept[${ci}] (${c?.id ?? '?'}): ${issues.join(', ')}`);
            }
        });
        sections.push({ ...section, concepts });
    });

    if (errors.length > 0) {
        console.warn(`[loader] ${errors.length} content issues in ${file}:`, errors);
    }

    return { ...week, sections, conceptCount: total };
}

function validateConcept(c) {
    const issues = [];
    if (!c || typeof c !== 'object') { issues.push('not an object'); return issues; }
    if (typeof c.id !== 'string' || c.id.trim() === '') issues.push('missing id');
    if (typeof c.term_he !== 'string' || c.term_he.trim() === '') issues.push('missing term_he');
    if (typeof c.short_explanation !== 'string' || c.short_explanation.trim() === '') issues.push('missing short_explanation');
    if (typeof c.everyday_example !== 'string' || c.everyday_example.trim() === '') issues.push('missing everyday_example');
    return issues;
}
