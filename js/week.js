/**
 * Entry point for week.html — a single week, loaded by ?w=<slug>.
 * e.g. week.html?w=09-10  ->  data/weeks/week-09-10.json
 */

import { loadIndex, loadWeek, loadQuiz, loadAllConcepts } from './data-loader.js';
import { applyCategoryTheme, cloneConceptCard } from './render.js';
import { mountQuiz } from './quiz.js';
import { buildTermIndex, initTermPopover } from './terms.js';

async function main() {
    const slug = new URLSearchParams(location.search).get('w');
    if (!slug) { showError('לא צוין שבוע. חזרו לדף הבית ובחרו שבוע.'); return; }

    let index;
    try {
        index = await loadIndex();
    } catch (err) {
        console.error(err);
        showError('לא הצלחנו לטעון את רשימת השבועות. בדוק שהשרת פעיל.');
        return;
    }

    const meta = (index.weeks ?? []).find((w) => w.id === `week-${slug}`);
    if (!meta) { showError(`לא נמצא שבוע "${slug}".`); return; }
    if (meta.status !== 'ready') {
        showError('התוכן של השבוע הזה עדיין לא נכתב. הוא יתווסף בקרוב.');
        return;
    }

    applyCategoryTheme(document.documentElement, meta.category, index);

    let week;
    try {
        week = await loadWeek(meta.file);
    } catch (err) {
        console.error(err);
        showError(`לא הצלחנו לטעון את התוכן של ${meta.titleHe}.`);
        return;
    }

    document.title = `שבוע ${week.number}: ${week.titleHe} — מדריך AWS`;

    // Global term index (across all weeks) powers inline acronym tooltips.
    let termIndex = null;
    try {
        termIndex = buildTermIndex(await loadAllConcepts(index));
        initTermPopover();
    } catch (err) {
        console.warn('[week] term index unavailable:', err);
    }

    renderHero(week);
    renderSectionsAndToc(week, termIndex);
    await maybeMountQuiz(meta, termIndex);
    wireScrollSpy();
}

/** Load the week's quiz (if any) and mount it after the concept sections. */
async function maybeMountQuiz(meta, termIndex) {
    const quizPath = meta.file.replace(/\.json$/, '.quiz.json');
    const quiz = await loadQuiz(quizPath);
    if (!quiz) return;
    mountQuiz(
        document.getElementById('week-content'),
        document.getElementById('week-toc-list'),
        quiz,
        termIndex,
    );
}

function renderHero(week) {
    document.querySelector('[data-role="hero-number"]').textContent = `שבוע ${week.number}`;
    document.querySelector('[data-role="hero-title"]').textContent = week.titleHe ?? '';
    const enEl = document.querySelector('[data-role="hero-en"]');
    enEl.textContent = week.titleEn ?? '';
    const introEl = document.querySelector('[data-role="hero-intro"]');
    if (week.intro) introEl.textContent = week.intro;
    else introEl.hidden = true;
}

function renderSectionsAndToc(week, termIndex) {
    const content = document.getElementById('week-content');
    const tocList = document.getElementById('week-toc-list');
    const cardTmpl = document.getElementById('concept-card-template');
    content.replaceChildren();
    tocList.replaceChildren();

    let delay = 0;
    let sectionNum = 0;
    week.sections.forEach((section) => {
        if (!section.concepts || section.concepts.length === 0) return;
        sectionNum++;

        // TOC entry
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = `#${section.id}`;
        a.textContent = section.titleHe ?? section.id;
        a.dataset.section = section.id;
        li.appendChild(a);
        tocList.appendChild(li);

        // Section block
        const sec = document.createElement('section');
        sec.className = 'week-section';
        sec.id = section.id;

        const h2 = document.createElement('h2');
        h2.className = 'week-section-title';
        h2.dataset.index = String(sectionNum).padStart(2, '0');
        h2.textContent = section.titleHe ?? '';
        sec.appendChild(h2);

        if (section.note) {
            const note = document.createElement('p');
            note.className = 'week-section-note';
            note.textContent = section.note;
            sec.appendChild(note);
        }

        const grid = document.createElement('div');
        grid.className = 'concept-grid';
        section.concepts.forEach((concept) => {
            const resolved = { ...concept, category: concept.category ?? week.category };
            grid.appendChild(cloneConceptCard(cardTmpl, resolved, {
                delayIndex: delay++,
                relatedHref: (id) => `glossary.html#${id}`,
                termIndex,
            }));
        });
        sec.appendChild(grid);
        content.appendChild(sec);
    });
}

/** Highlight the TOC entry for the section currently in view. */
function wireScrollSpy() {
    const links = [...document.querySelectorAll('#week-toc-list a')];
    if (links.length === 0) return;
    const byId = new Map(links.map((a) => [a.dataset.section, a]));

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            links.forEach((a) => a.classList.remove('is-active'));
            byId.get(entry.target.id)?.classList.add('is-active');
        });
    }, { rootMargin: '-30% 0px -60% 0px', threshold: 0 });

    document.querySelectorAll('.week-section').forEach((sec) => observer.observe(sec));
}

function showError(msg) {
    const content = document.getElementById('week-content');
    const toc = document.querySelector('.week-toc');
    if (toc) toc.hidden = true;
    if (content) {
        const div = document.createElement('div');
        div.className = 'loading-placeholder';
        div.textContent = msg;
        content.replaceChildren(div);
    }
}

main();
