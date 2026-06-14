/**
 * End-of-week quiz. Each load shows SHOW random questions drawn from the
 * week's bank (data/weeks/week-XX.quiz.json). The set rotates every refresh:
 * we remember the previous set in localStorage and exclude it, so consecutive
 * sets are disjoint (well beyond the "at least half change" requirement) as
 * long as the bank is comfortably larger than SHOW. Option order is also
 * shuffled per render so positions can't be memorized.
 */

import { setText } from './terms.js';

const SHOW = 10;
const LETTERS = ['א', 'ב', 'ג', 'ד', 'ה'];

/* ---- small utils ---- */
function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}
function storageGet(key) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : []; }
    catch { return []; }
}
function storageSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* private mode: ignore */ }
}

/** Pick SHOW bank indices, excluding the previously shown set when possible. */
function pickIndices(bankLen, lastShown) {
    const want = Math.min(SHOW, bankLen);
    const last = new Set(lastShown);
    const fresh = [];
    for (let i = 0; i < bankLen; i++) if (!last.has(i)) fresh.push(i);
    let chosen = shuffle(fresh).slice(0, want);
    if (chosen.length < want) {
        // bank too small to fully avoid repeats: top up from the previous set
        const topUp = shuffle([...lastShown]).filter((i) => i < bankLen && !chosen.includes(i));
        chosen = chosen.concat(topUp.slice(0, want - chosen.length));
    }
    return chosen;
}

/** Return a copy of a question with its 4 options shuffled (answer remapped). */
function shuffleOptions(question) {
    const order = shuffle([0, 1, 2, 3]);
    return {
        q: question.q,
        options: order.map((i) => question.options[i]),
        answer: order.indexOf(question.answer),
        explanation: question.explanation,
    };
}

/**
 * Mount a quiz section at the end of the week content, and add a TOC entry.
 * @param {HTMLElement} contentEl  the #week-content column
 * @param {HTMLElement} tocListEl  the #week-toc-list
 * @param {object} quiz  { id, questions: [{ q, options[4], answer, explanation }] }
 */
export function mountQuiz(contentEl, tocListEl, quiz, termIndex) {
    const bank = quiz.questions;
    const storageKey = `awsguide:quiz:${quiz.id || 'week'}`;

    const section = document.createElement('section');
    section.className = 'week-section week-quiz';
    section.id = 'quiz';

    const head = document.createElement('div');
    head.className = 'quiz-head';
    const row = document.createElement('div');
    row.className = 'quiz-head-row';
    const h2 = document.createElement('h2');
    h2.className = 'quiz-title';
    h2.textContent = 'שאלון לסיכום השבוע';
    const score = document.createElement('span');
    score.className = 'quiz-score';
    row.append(h2, score);
    const sub = document.createElement('p');
    sub.className = 'quiz-sub';
    head.append(row, sub);
    section.append(head);

    const list = document.createElement('div');
    list.className = 'quiz-list';
    section.append(list);

    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'btn btn-ghost quiz-reset';
    reset.textContent = 'שאלות חדשות';
    section.append(reset);

    contentEl.append(section);

    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = '#quiz';
    a.textContent = 'שאלון לסיכום';
    a.dataset.section = 'quiz';
    li.append(a);
    tocListEl.append(li);

    let shown = [];
    let correct = 0;
    const setScore = () => { score.textContent = `${correct} / ${shown.length}`; };

    function build() {
        // choose a fresh set, excluding the previously persisted one
        const lastShown = storageGet(storageKey);
        const indices = pickIndices(bank.length, lastShown);
        storageSet(storageKey, indices);
        shown = indices.map((i) => shuffleOptions(bank[i]));

        sub.textContent = bank.length > SHOW
            ? `${shown.length} שאלות אקראיות מתוך מאגר של ${bank.length}. הן מתחלפות בכל רענון או לחיצה על "שאלות חדשות".`
            : `${shown.length} שאלות ברמה אקדמית. בחרו תשובה כדי לבדוק את עצמכם ולקבל הסבר.`;

        list.replaceChildren();
        correct = 0;
        setScore();

        shown.forEach((question, qi) => {
            const card = document.createElement('article');
            card.className = `quiz-q reveal d${Math.min(8, (qi % 8) + 1)}`;

            const num = document.createElement('span');
            num.className = 'quiz-q-num';
            num.textContent = `שאלה ${qi + 1} מתוך ${shown.length}`;

            const qtext = document.createElement('p');
            qtext.className = 'quiz-q-text';
            setText(qtext, question.q, termIndex);

            const ul = document.createElement('ul');
            ul.className = 'quiz-options';

            const explain = document.createElement('div');
            explain.className = 'quiz-explain';
            explain.hidden = true;
            const verdict = document.createElement('span');
            verdict.className = 'quiz-explain-verdict';
            const etext = document.createElement('p');
            etext.className = 'quiz-explain-text';
            explain.append(verdict, etext);

            card.append(num, qtext, ul, explain);

            question.options.forEach((opt, oi) => {
                const liEl = document.createElement('li');
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'quiz-option';
                const letter = document.createElement('span');
                letter.className = 'quiz-opt-letter';
                letter.textContent = LETTERS[oi] ?? '';
                const t = document.createElement('span');
                t.className = 'quiz-opt-text';
                t.textContent = opt;
                btn.append(letter, t);
                liEl.append(btn);
                ul.append(liEl);
                btn.addEventListener('click', () => choose(card, ul, question, oi, explain, verdict, etext));
            });

            list.append(card);
        });
    }

    function choose(card, ul, question, chosen, explain, verdict, etext) {
        if (card.dataset.answered) return;
        card.dataset.answered = '1';

        const buttons = [...ul.querySelectorAll('.quiz-option')];
        buttons.forEach((b, i) => {
            b.disabled = true;
            if (i === question.answer) b.classList.add('is-correct');
        });
        const ok = chosen === question.answer;
        if (ok) correct++;
        else buttons[chosen]?.classList.add('is-incorrect');

        explain.hidden = false;
        verdict.textContent = ok ? 'תשובה נכונה' : 'תשובה שגויה';
        verdict.dataset.correct = ok ? 'yes' : 'no';
        setText(etext, question.explanation ?? '', termIndex);
        setScore();
    }

    reset.addEventListener('click', () => { build(); section.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    build();
}
