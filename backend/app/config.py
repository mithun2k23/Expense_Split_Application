import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
ENVIRONMENT = os.getenv("ENVIRONMENT", "development")
APP_URL = os.getenv("APP_URL", "http://localhost:5173").rstrip("/")
DATA_FILE = Path(os.getenv("DATA_FILE", str(BASE_DIR / "data" / "tripsplit.json")))
# PostgreSQL connection string. When set, trips are stored there instead of DATA_FILE.
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
SECRET_KEY = os.getenv("SECRET_KEY", "dev-insecure-secret-change-me")
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()]
FRONTEND_DIST = Path(os.getenv("FRONTEND_DIST", str(BASE_DIR.parent / "frontend" / "dist")))
APP_NAME = os.getenv("APP_NAME", "TripSplit")
INVITE_DEFAULT_DAYS = int(os.getenv("INVITE_DEFAULT_DAYS", "0"))  # 0 = never expires
UPI_ENABLED = os.getenv("UPI_ENABLED", "true").lower() == "true"
# Secret known only to the app owner. Lets an entry be erased permanently from history. Empty = feature disabled.
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "")

if ENVIRONMENT == "production" and SECRET_KEY == "dev-insecure-secret-change-me":
    raise RuntimeError("SECRET_KEY must be set in production.")
