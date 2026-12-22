from typing import List
from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class AgentSettings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_fallback_models: str = "gemini-3.5-flash-lite,gemini-3.5-flash"
    gemini_temperature: float = 0.2
    gemini_thinking_budget: int = 0
    max_auto_refund_limit: float = 10000.00
    max_agent_iterations: int = 6

    @property
    def fallback_model_list(self) -> List[str]:
        models = [m.strip() for m in self.gemini_fallback_models.split(",") if m.strip()]
        ordered = [self.gemini_model] + [m for m in models if m != self.gemini_model]
        return ordered


agent_settings = AgentSettings()
