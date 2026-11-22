import logging
import uuid

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from app import config
from app.api import routes_ledger, routes_trips
from app.utils.errors import AppError

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("tripsplit")

app = FastAPI(title=f"{config.APP_NAME} API", version="1.0.0",
              description="Private trip expense splitter. All money values are integer minor units (paise). "
                          "Balances are always computed on the server.")
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"],
                   expose_headers=["Content-Disposition"])


def _err(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)


@app.middleware("http")
async def request_log(request: Request, call_next):
    rid = uuid.uuid4().hex[:8]
    response = await call_next(request)
    response.headers["X-Request-ID"] = rid
    if request.url.path.startswith("/api"):
        # path + status only: never log tokens, headers or bodies
        log.info("req=%s %s %s -> %s", rid, request.method, request.url.path, response.status_code)
    return response


@app.exception_handler(AppError)
async def app_error(_: Request, exc: AppError):
    return _err(exc.status_code, exc.code, exc.message)


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, exc: RequestValidationError):
    first = exc.errors()[0] if exc.errors() else {}
    loc = ".".join(str(x) for x in first.get("loc", []) if x != "body")
    return _err(422, "INVALID_REQUEST", f"Please check the form{(': ' + loc) if loc else ''}.")


@app.exception_handler(Exception)
async def unhandled(_: Request, exc: Exception):
    log.exception("unhandled error")
    return _err(500, "INTERNAL_ERROR", "Something went wrong. Please try again.")


app.include_router(routes_trips.router)
app.include_router(routes_ledger.router)

# Serve the built frontend (single-process deployment). In dev, Vite serves it on :5173.
if config.FRONTEND_DIST.exists():
    @app.get("/{full_path:path}", include_in_schema=False)
    def spa(full_path: str):
        if full_path.startswith("api/"):
            return _err(404, "NOT_FOUND", "Not found.")
        target = (config.FRONTEND_DIST / full_path).resolve()
        if full_path and target.is_file() and config.FRONTEND_DIST.resolve() in target.parents:
            return FileResponse(target)
        return FileResponse(config.FRONTEND_DIST / "index.html")
