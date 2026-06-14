# מדריך AWS לקורס מחשוב ענן

אתר לימוד וחזרה לקורס "יסודות מחשוב ענן". כל מושג מהמצגות מקבל הסבר פשוט בכמה מילים,
דוגמה מהחיים, ופרטים מלאים מהשקף. אפשר לקרוא לפי שבוע, או לחפש מושג במילון המונחים.

## איך מריצים

האתר טוען את התוכן מקבצי JSON דרך `fetch`, ולכן הוא חייב לרוץ דרך שרת (לא לפתוח את
הקובץ ישירות עם `file://`). שרת סטטי פשוט מספיק. למשל מתוך תיקיית הפרויקט:

```bash
python -m http.server 8000
# או
npx serve .
```

ואז לפתוח בדפדפן: <http://localhost:8000>

## מבנה

```
index.html         דף בית: גריד כרטיסי שבועות
week.html?w=09-10  עמוד שבוע יחיד, נטען לפי הפרמטר w
glossary.html      מילון מונחים גלובלי עם חיפוש וסינון
architecture.html  דיאגרמת ארכיטקטורה, כל אלמנט מקושר למילון
css/               base, themes, components, pages
js/                data-loader, render, home, week, glossary
data/index.json    רישום השבועות + פלטות צבע לכל קטגוריה
data/weeks/        קובץ JSON לכל שבוע (התוכן עצמו)
```

## הוספת תוכן

כל הוספה היא הזנת נתונים בלבד, בלי לגעת ב-HTML/JS/CSS:

1. כותבים `data/weeks/week-XX.json` (מבנה: `sections[]`, ובכל סקשן `concepts[]`).
   כל מושג: `id`, `term_he`, `term_en`, `category`, `short_explanation`,
   `everyday_example`, `details`, `source_slide`, `related`.
2. ב-`data/index.json` משנים את אותו שבוע ל-`"status": "ready"` ומעדכנים `conceptCount`.

`details` יכול להיות מחרוזת אחת, או מערך שכל איבר בו הוא פסקה (מחרוזת)
או רשימת תבליטים בצורת `{ "list": ["...", "..."] }`.
