
import json
import random
import re
from pathlib import Path

from exceptions import WordListNotFoundError, InvalidWordListError


class Word:
    _GERMAN_ONLY_CHARS = {"ä": "a", "ö": "o", "ü": "u", "ß": "ss"}
    _ARTICLE_PATTERN = re.compile(r"^(der|die|das)\s+")

    def __init__(self, de: str, en: str):
        if not de or not en:
            raise InvalidWordListError("Word must have both 'de' and 'en' set")
        self.de = de.strip()
        self.en = en.strip()

    @classmethod
    def _normalize(cls, text: str) -> str:
        text = text.lower().strip()
        for ger_chars, ascii_char in cls._GERMAN_ONLY_CHARS.items():
            text = text.replace(ger_chars, ascii_char)

        text = re.sub(r"[.,!?]", "", text)
        text = re.sub(r"\s+", " ", text)
        return text

    def accepted_forms(self, side: str) -> list:
        raw = self.de if side == "de" else self.en
        parts = [self._normalize(p) for p in re.split(r",\s*", raw)]

        forms = []
        for form in parts:
            if form not in forms:
                forms.append(form)
            without_article = self._ARTICLE_PATTERN.sub("", form)
            if without_article not in forms:
                forms.append(without_article)

        full = self._normalize(raw)
        if full not in forms:
            forms.append(full)

        return forms

    def matches(self, typed: str, direction: str) -> bool:
        answer_side = "en" if direction == "de-en" else "de"
        return self._normalize(typed) in self.accepted_forms(answer_side)

    def to_dict(self) -> dict:
        return {"de": self.de, "en": self.en}

    def __repr__(self) -> str:
        return f"Word({self.de} <-> {self.en})"


class WordList:

    _ID_PATTERN = re.compile(r"^[a-z0-9_-]+$")

    def __init__(self, list_id: str, name: str, words: list):
        if not self._ID_PATTERN.match(list_id):
            raise InvalidWordListError(
                f"Invalid list id {list_id}: use lowercase letters, digits, '-' or '_'"
            )
        if not name:
            raise InvalidWordListError("Word list must have a non-empty name")
        self.id = list_id
        self.name = name
        self.words = list(words)

    @classmethod
    def from_json(cls, path) -> "WordList":
        path = Path(path)
        if not path.exists():
            raise WordListNotFoundError(f"Word list file not found: {path.name}")
        try:
            with open(path, "r", encoding="utf-8") as fp:
                data = json.load(fp)
        except (json.JSONDecodeError, OSError) as e:
            raise InvalidWordListError(f"Could not read {path.name}: {e}") from e

        name = data.get("name", path.stem)
        raw_words = data.get("words", [])
        if not isinstance(raw_words, list):
            raise InvalidWordListError(f"'words' must be a list in {path.name}")

        words = [
            Word(w["de"], w["en"])
            for w in raw_words
            if isinstance(w, dict) and w.get("de") and w.get("en")
        ]
        return cls(list_id=path.stem, name=name, words=words)

    def save(self, directory) -> Path:
        directory = Path(directory)
        directory.mkdir(parents=True, exist_ok=True)
        path = directory / f"{self.id}.json"
        with open(path, "w", encoding="utf-8") as fp:
            json.dump(
                {"name": self.name, "words": [w.to_dict() for w in self.words]},
                fp,
                ensure_ascii=False,
                indent=2,
            )
        return path

    def random_sample(self, n: int) -> list:
        n = max(0, min(n, len(self.words)))
        if n == 0:
            return []
        return random.sample(self.words, n)

    def __len__(self) -> int:
        return len(self.words)

    def __iter__(self):
        return iter(self.words)

    def __getitem__(self, idx: int) -> Word:
        return self.words[idx]

    def __repr__(self) -> str:
        return f"WordList({self.id}, {len(self)} words)"


class WordListRepository:
    def __init__(self, directory):
        self.directory = Path(directory)
        self.directory.mkdir(parents=True, exist_ok=True)

    def load_all(self) -> dict:
        result = {}
        for path in sorted(self.directory.glob("*.json")):
            try:
                wl = WordList.from_json(path)
                result[wl.id] = wl
            except InvalidWordListError as e:
                print(f"[WordListRepository] Skipping {path.name}: {e}")
        return result

    def get(self, list_id: str) -> WordList:
        return WordList.from_json(self.directory / f"{list_id}.json")
