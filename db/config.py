from dataclasses import Field
from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path
from dotenv import load_dotenv
import os

# Explicitly load the root .env file regardless of current working directory
ROOT_ENV_PATH = Path(__file__).resolve().parent.parent.parent / ".env"
if ROOT_ENV_PATH.exists():
    load_dotenv(dotenv_path=ROOT_ENV_PATH)
else:
    load_dotenv()

class Settings(BaseSettings):
    app_name: str = os.getenv("APP_NAME", "ProjectFlow Week 6")
    host: str = os.getenv("HOST", "127.0.0.1")
    port: int = int(os.getenv("PORT", "8000"))
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./retailco.db")
    log_level: str = os.getenv("LOG_LEVEL", "INFO")

    # Security
    environment: str = os.getenv("ENVIRONMENT", os.getenv("NODE_ENV", "development"))
    jwt_secret_key: str = os.getenv("JWT_SECRET_KEY", "change-this-to-a-long-random-secret-key")
    jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256")
    access_token_expire_minutes: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))
    refresh_token_expire_days: int = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7"))
    cors_origins: str = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000,http://localhost:80",
    )

    @property
    def is_prod(self) -> bool:
        return self.environment.strip().lower() == "production"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip() and o.strip() != "*"]

    # Auth User
    auth_username: str = os.getenv("AUTH_USERNAME", "eileen")
    auth_full_name: str = os.getenv("AUTH_FULL_NAME", "Eileen Mascarenhas")
    auth_password: str = os.getenv("AUTH_PASSWORD", "password123")

    # Support User
    support_username: str = os.getenv("SUPPORT_USERNAME", "support@gmail.com")
    support_full_name: str = os.getenv("SUPPORT_FULL_NAME", "Support Team")
    support_password: str = os.getenv("SUPPORT_PASSWORD", "support123")

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    

@lru_cache
def get_settings() -> Settings:
    return Settings()