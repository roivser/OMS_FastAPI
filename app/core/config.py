import os
from pydantic_settings import BaseSettings, SettingsConfigDict

# Получаем абсолютный путь до корня проекта
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../"))

class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=os.path.join(BASE_DIR, ".env"), 
        env_file_encoding='utf-8'
    )
    DATABASE_URL: str
    SECRET_KEY: str

settings = Settings()