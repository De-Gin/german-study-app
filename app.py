import json
from pathlib import Path

from flask import Flask, render_template, request, jsonify

from models import WordList, WordListRepository
from quiz import Quiz, Question
from decorators import log_route, handle_app_errors, require_json_fields
from exceptions import (
    StudyAppError,
    InvalidWordListError,
    InvalidQuestionError,
)


app = Flask(__name__)



WORDLISTS_DIR = Path(__file__).parent / "wordlists"
repo = WordListRepository(WORDLISTS_DIR)


@app.errorhandler(StudyAppError)
def handle_study_app_error(e: StudyAppError):
    return jsonify(e.to_dict()), e.status_code


@app.route("/")
@log_route
def index():
    lists = repo.load_all()
    present_lists = {
        list_id: {"name": wl.name, "count": len(wl)}
        for list_id, wl in lists.items()
    }
    return render_template("index.html", lists=present_lists)


@app.route("/study/<list_id>")
@log_route
@handle_app_errors
def study(list_id: str):
    wl = repo.get(list_id)
    wordlist_view = {"name": wl.name, "words": [w.to_dict() for w in wl]}
    return render_template("study.html", list_id=list_id, wordlist=wordlist_view)



@app.route("/api/words/<list_id>")
@log_route
@handle_app_errors
def api_words(list_id: str):
    wl = repo.get(list_id)
    return jsonify({"name": wl.name, "words": [w.to_dict() for w in wl]})


@app.route("/api/lists", methods=["GET"])
@log_route
def api_lists():
    lists = repo.load_all()
    return jsonify([
        {"id": list_id, "name": wl.name, "count": len(wl)}
        for list_id, wl in lists.items()
    ])


@app.route("/api/lists", methods=["POST"])
@log_route
@handle_app_errors
@require_json_fields("id", "name", "words")
def api_create_list():
    data = request.get_json() or {}
    raw_words = data["words"]
    if not isinstance(raw_words, list) or not raw_words:
        raise InvalidWordListError("'words' must be a non-empty list")

    from models import Word
    words = [
        Word(w["de"], w["en"])
        for w in raw_words
        if isinstance(w, dict) and w.get("de") and w.get("en")
    ]
    if not words:
        raise InvalidWordListError("No valid word pairs in 'words'")

    wl = WordList(list_id=data["id"], name=data["name"], words=words)
    wl.save(WORDLISTS_DIR)
    return jsonify({"id": wl.id, "name": wl.name, "count": len(wl)})


@app.route("/api/quiz/<list_id>", methods=["POST"])
@log_route
@handle_app_errors
def api_quiz(list_id: str):
    data = request.get_json() or {}
    direction = data.get("direction", "de-en")
    qtype = data.get("qtype", "multiple")

    wl = repo.get(list_id)
    quiz = Quiz(wl, direction=direction, qtype=qtype)
    quiz.generate()
    return jsonify({"questions": [q.to_dict() for q in quiz.questions]})


@app.route("/api/test/build/<list_id>", methods=["POST"])
@log_route
@handle_app_errors
def api_test_build(list_id: str):
    data = request.get_json() or {}
    word_index = int(data.get("word_index", 0))
    qtype = data.get("qtype", "multiple")
    direction = data.get("direction", "de-en")

    wl = repo.get(list_id)
    if not (0 <= word_index < len(wl)):
        raise InvalidQuestionError(f"word_index {word_index} out of range")

    question = Question(wl[word_index], direction, qtype, pool=list(wl))
    payload = question.to_dict()
    payload["word_index"] = word_index
    return jsonify(payload)


@app.route("/api/check", methods=["POST"])
@log_route
@handle_app_errors
@require_json_fields("typed", "correct")
def api_check():
    from models import Word
    data = request.get_json()
    typed = data["typed"]
    correct = data["correct"]

    probe = Word(correct, correct)
    is_correct = probe.matches(typed, "de-en") or probe.matches(typed, "en-de")
    return jsonify({"correct": is_correct})


@app.route("/api/hint", methods=["POST"])
@log_route
@handle_app_errors
@require_json_fields("answer")
def api_hint():
    from models import Word
    data = request.get_json()
    answer = str(data["answer"])
    level = int(data.get("level", 1))

    probe_word = Word("placeholder", answer)
    probe_q = Question(probe_word, "de-en", "typing")
    return jsonify({"hint": probe_q.hint(level)})



DEFAULT_LIST = {
    "name": "Stadt & Land vocabulary",
    "words": [
        {"de": "die Altstadt", "en": "old town"},
        {"de": "auf dem Lande", "en": "in the countryside"},
        {"de": "das Ausland", "en": "abroad"},
        {"de": "die Brücke", "en": "bridge"},
        {"de": "der Dom", "en": "cathedral"},
        {"de": "das Dorf, die Dörfer", "en": "village"},
        {"de": "das Fernsehen", "en": "TV"},
        {"de": "das Gebäude, die Gebäuden", "en": "building"},
        {"de": "der Hauptbahnhof", "en": "main train station"},
        {"de": "die Hauptstadt", "en": "capital city"},
        {"de": "das Haus, die Häuser", "en": "house"},
        {"de": "die Kirche", "en": "church"},
        {"de": "das Land, die Länder", "en": "country"},
        {"de": "der Marktplatz", "en": "market place"},
        {"de": "die Moschee", "en": "mosque"},
        {"de": "die orthodoxe Kirche", "en": "orthodox church"},
        {"de": "das Schloss, die Schlösser", "en": "castle"},
        {"de": "die Sehenswürdigkeit, -en", "en": "tourist attractions"},
        {"de": "der Staat, die Staaten", "en": "state"},
        {"de": "die Stadt, die Städte", "en": "city"},
        {"de": "das Stadttor", "en": "city gate"},
        {"de": "die Statue", "en": "statue"},
        {"de": "das Treffen", "en": "meeting"},
        {"de": "der Turm, die Türme", "en": "tower"},
    ],
}


def seed_default():
    if not list(WORDLISTS_DIR.glob("*.json")):
        path = WORDLISTS_DIR / "stadt-und-land.json"
        with open(path, "w", encoding="utf-8") as fp:
            json.dump(DEFAULT_LIST, fp, ensure_ascii=False, indent=2)
        print(f"Seeded default word list at {path}")


seed_default()


if __name__ == "__main__":
    print("\n  German Study App")
    print("  ----------------")
    print("  Open http://127.0.0.1:5000 in your browser.\n")
    app.run(debug=True, host="127.0.0.1", port=5000)