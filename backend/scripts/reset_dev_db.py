"""Delete the local JSON data file (development only)."""
from app import config

if config.ENVIRONMENT == "production":
    raise SystemExit("Refusing to reset in production.")
if config.DATA_FILE.exists():
    config.DATA_FILE.unlink()
    print(f"Removed {config.DATA_FILE}")
else:
    print("Nothing to reset.")
