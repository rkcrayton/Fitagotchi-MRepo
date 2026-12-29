from pydantic_settings import BaseSettings
import os


class Settings(BaseSettings):
    APP_NAME: str = "Fitigachi"
    SECRET_KEY: str
    PORT: int = 8000
    DEBUG: bool = True
    DATABASE_URL: str
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""

    class Config:
        env_file = ".env" if os.path.exists(".env") else "../.env"
        extra = "ignore"


settings = Settings()