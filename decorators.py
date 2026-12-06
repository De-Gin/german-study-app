
import time
from functools import wraps

from flask import request, jsonify

from exceptions import StudyAppError


def log_route(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        try:
            result = func(*args, **kwargs)
            status = "ok"
            return result
        except Exception as e:
            status = f"raised {type(e).__name__}"
            raise
        finally:
            elapsed_ms = (time.perf_counter() - start) * 1000
            print(
                f"[{request.method}] {request.path} "
                f"-> {status} ({elapsed_ms:.1f} ms)"
            )

    return wrapper


def handle_app_errors(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        try:
            return func(*args, **kwargs)
        except StudyAppError as e:
            return jsonify(e.to_dict()), e.status_code

    return wrapper



def require_json_fields(*fields: str):
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            data = request.get_json(silent=True) or {}
            missing = [f for f in fields if f not in data or data[f] in ("", None)]
            if missing:
                return (
                    jsonify({
                        "error": f"Missing required field(s): {', '.join(missing)}",
                        "type": "MissingFieldError",
                    }),
                    400,
                )
            return func(*args, **kwargs)

        return wrapper

    return decorator