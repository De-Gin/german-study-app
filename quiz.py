import random
from typing import Iterator

from models import Word, WordList
from exceptions import InvalidQuestionError


class AnswerRecord:
    def __init__(self, question: "Question", typed: str, was_correct: bool):
        self.question = question
        self.typed = typed
        self.was_correct = was_correct

    def to_dict(self) -> dict:
        return {
            "prompt": self.question.prompt,
            "answer": self.question.answer,
            "typed": self.typed,
            "was_correct": self.was_correct,
        }


class Question:
    VALID_TYPES = {"multiple", "typing"}
    VALID_DIRECTIONS = {"de-en", "en-de", "mixed"}

    def __init__(
        self,
        word: Word,
        direction: str,
        qtype: str,
        pool: list = None,
    ):
        if qtype not in self.VALID_TYPES:
            raise InvalidQuestionError(f"Unknown question type: {qtype!r}")
        if direction not in self.VALID_DIRECTIONS:
            raise InvalidQuestionError(f"Unknown direction: {direction!r}")

        self.word = word
        self.qtype = qtype
        if direction == "mixed":
            self.direction = random.choice(["de-en", "en-de"])
        else:
            self.direction = direction


        if self.direction == "de-en":
            self.prompt = word.de
            self.answer = word.en
            self.q_label, self.a_label = "German", "English"
        else:
            self.prompt = word.en
            self.answer = word.de
            self.q_label, self.a_label = "English", "German"

        self.options = None
        if qtype == "multiple":
            self.options = self._build_options(pool or [])


    def _build_options(self, pool: list) -> list:
        options = [
            (w.en if self.direction == "de-en" else w.de)
            for w in pool
            if w is not self.word
        ]
        random.shuffle(options)

        distractors = []
        for c in options:
            if len(distractors) >= 3:
                break
            if c != self.answer and c not in distractors:
                distractors.append(c)

        options = distractors + [self.answer]
        random.shuffle(options)
        return options


    def check(self, typed: str) -> bool:
        return self.word.matches(typed, self.direction)

    def hint(self, level: int) -> str:
        primary = self.answer.strip()
        if not primary:
            return ""
        if level <= 1:
            return f"Starts with: {primary[0]}"

        reveal = min(level - 1, len(primary))

        rendered = []
        revealed = 0
        for ch in primary:
            if ch == " ":
                rendered.append(" ")
            elif revealed < reveal:
                rendered.append(ch)
                revealed += 1
            else:
                rendered.append("_")
        return " ".join(rendered)


    def to_dict(self) -> dict:
        d = {
            "type": self.qtype,
            "question": self.prompt,
            "answer": self.answer,
            "q_label": self.q_label,
            "a_label": self.a_label,
        }
        if self.options is not None:
            d["options"] = self.options
        return d

    def __repr__(self) -> str:
        return f"Question({self.prompt} -> {self.answer}, {self.qtype})"


class Quiz:
    def __init__(self, wordlist: WordList, direction: str = "de-en", qtype: str = "multiple"):
        self.wordlist = wordlist
        self.direction = direction
        self.qtype = qtype
        self.questions: list = []
        self.current_index = 0
        self.correct_count = 0
        self.wrong_count = 0
        self.history: list = []


    def generate(self) -> None:
        words = list(self.wordlist)
        random.shuffle(words)
        pool = list(self.wordlist)
        self.questions = [
            Question(w, self.direction, self.qtype, pool=pool) for w in words
        ]
        self.current_index = 0
        self.correct_count = 0
        self.wrong_count = 0
        self.history = []

    def iter_remaining(self) -> Iterator[Question]:
        while self.current_index < len(self.questions):
            yield self.questions[self.current_index]
            self.current_index += 1

    def submit_answer(self, typed: str) -> bool:
        if self.is_finished():
            raise InvalidQuestionError("No more questions in this quiz")

        question = self.questions[self.current_index]
        was_correct = question.check(typed)

        if was_correct:
            self.correct_count += 1
        else:
            self.wrong_count += 1

        self.history.append(AnswerRecord(question, typed, was_correct))
        return was_correct

    def sort_by_difficulty(self) -> None:

        remaining = self.questions[self.current_index:]
        remaining.sort(key=lambda q: len(q.answer))
        self.questions = self.questions[:self.current_index] + remaining

    def wrong_answers(self) -> list:
        return list(filter(lambda r: not r.was_correct, self.history))



    def is_finished(self) -> bool:
        return self.current_index >= len(self.questions)


    def progress(self) -> dict:
        total = len(self.questions)
        answered = len(self.history)
        return {
            "answered": answered,
            "total": total,
            "correct": self.correct_count,
            "wrong": self.wrong_count,
            "percent": round(100 * answered / total) if total else 0,
            "finished": self.is_finished(),
        }