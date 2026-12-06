class StudyAppError(Exception):

    status_code = 400

    def __init__(self, message: str = ""):
        super().__init__(message)
        self.message = message or self.__class__.__doc__ or "Application error"

    def to_dict(self) -> dict:
        return {"error": self.message, "type": self.__class__.__name__}


class WordListNotFoundError(StudyAppError):
    status_code = 404


class InvalidWordListError(StudyAppError):
    status_code = 422


class InvalidQuestionError(StudyAppError):
    status_code = 400