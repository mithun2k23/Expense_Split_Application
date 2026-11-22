"""Application errors rendered as {"error": {"code", "message"}}."""


class AppError(Exception):
    status_code = 400

    def __init__(self, code: str, message: str, status_code: int | None = None):
        super().__init__(message)
        self.code = code
        self.message = message
        if status_code is not None:
            self.status_code = status_code


class SplitError(AppError):
    def __init__(self, message: str, code: str = "INVALID_SPLIT"):
        super().__init__(code, message, 422)


class NotFound(AppError):
    def __init__(self, message: str = "Not found.", code: str = "NOT_FOUND"):
        super().__init__(code, message, 404)


class Forbidden(AppError):
    def __init__(self, message: str = "You don't have permission to do that.", code: str = "FORBIDDEN"):
        super().__init__(code, message, 403)


class Unauthorized(AppError):
    def __init__(self, message: str = "Please open the trip invite link to continue.", code: str = "UNAUTHORIZED"):
        super().__init__(code, message, 401)
