# German Study App

A Quizlet-style web app for learning German vocabulary, built with Flask and a plain-JavaScript front end.

## Study modes

- **Flashcards:** flip through the list.
- **Multiple choice:** pick the translation from four options.
- **Typing:** type the translation, with hints that reveal the answer one letter at a time.
- **Test:** an adaptive round. Nine words are active at a time; each one needs a correct multiple-choice answer and then a correct typed answer to count as mastered, and a new word takes its place.

Every mode works in both directions (DE → EN and EN → DE). Typed answers are forgiving: case, punctuation and extra spaces are ignored, `ä ö ü ß` can be typed as `a o u ss`, the article (`der`/`die`/`das`) is optional, and any of several comma-separated meanings counts.

## Run

Python 3.10+:

```bash
python -m venv .venv
.venv\Scripts\activate          # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000. On first launch the app adds a default list, `stadt-und-land.json`, with 24 town and country words.

## Word lists

**In the app:** use "Create new list" on the home page and paste pairs, either one pair per line separated by a pipe (`der Hund | dog`) or German and English on alternating lines.

**By hand:** put a JSON file in `wordlists/`. The filename (lowercase letters, digits, `-` and `_`) becomes the list's id in the URL.

```json
{
    "name": "My vocabulary",
    "words": [
        {"de": "der Hund", "en": "dog"},
        {"de": "die Katze", "en": "cat"}
    ]
}
```

## Structure

```
app.py          Flask routes: pages plus a JSON API (/api/lists, /api/quiz, /api/test/build, /api/check, /api/hint)
models.py       Word (answer matching), WordList (JSON load/save), WordListRepository
quiz.py         Question (options, hints), Quiz (generator over remaining questions, progress), AnswerRecord
decorators.py   log_route, handle_app_errors (exceptions → JSON with status codes), require_json_fields
exceptions.py   StudyAppError and its subclasses, each with its own HTTP status
static/js/      core.js (state, flashcards, routing), quiz.js (multiple choice, typing), test.js (adaptive test)
templates/      home page and study screen
```

Built as the final project for the Practical Python (PPY) course at PJAIT, spring 2026.
