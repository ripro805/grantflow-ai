import json
from typing import Any
from django.conf import settings


class BaseLLMProvider:
    mode_name = "base"

    def is_available(self) -> bool:
        return False

    def generate_json(self, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        raise NotImplementedError

    def generate_text(self, system_prompt: str, user_prompt: str) -> str:
        raise NotImplementedError


class GeminiLLMProvider(BaseLLMProvider):
    mode_name = "gemini"

    def __init__(self):
        self.api_key = getattr(settings, "GEMINI_API_KEY", "")
        self.model = getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash")

    def is_available(self) -> bool:
        return bool(self.api_key)

    def generate_json(self, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=self.api_key)
        response = client.models.generate_content(
            model=self.model,
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                response_mime_type="application/json",
                temperature=0.2,
            ),
        )
        return json.loads(response.text)

    def generate_text(self, system_prompt: str, user_prompt: str) -> str:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=self.api_key)
        response = client.models.generate_content(
            model=self.model,
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                temperature=0.3,
            ),
        )
        return response.text or ""


class OpenAICompatibleProvider(BaseLLMProvider):
    mode_name = "openai_compatible"

    def __init__(self):
        self.api_key = getattr(settings, "OPENAI_API_KEY", "")
        self.base_url = getattr(settings, "OPENAI_BASE_URL", "") or "https://api.openai.com/v1"
        self.model = getattr(settings, "OPENAI_MODEL", "gpt-4o-mini")

    def is_available(self) -> bool:
        return bool(self.api_key)

    def _call(self, system_prompt: str, user_prompt: str, json_mode: bool = False) -> str:
        import httpx

        headers = {"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"}
        payload: dict[str, Any] = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.2,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}
        with httpx.Client(timeout=60.0) as client:
            r = client.post(f"{self.base_url.rstrip('/')}/chat/completions", headers=headers, json=payload)
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"]

    def generate_json(self, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        return json.loads(self._call(system_prompt, user_prompt, json_mode=True))

    def generate_text(self, system_prompt: str, user_prompt: str) -> str:
        return self._call(system_prompt, user_prompt, json_mode=False)


def get_active_llm_provider() -> BaseLLMProvider | None:
    preferred = getattr(settings, "AI_PROVIDER", "gemini").lower()
    if preferred == "gemini":
        gem = GeminiLLMProvider()
        if gem.is_available():
            return gem
    if preferred == "openai_compatible":
        oai = OpenAICompatibleProvider()
        if oai.is_available():
            return oai
    # Fallback check if another key is set
    gem = GeminiLLMProvider()
    if gem.is_available():
        return gem
    oai = OpenAICompatibleProvider()
    if oai.is_available():
        return oai
    return None
