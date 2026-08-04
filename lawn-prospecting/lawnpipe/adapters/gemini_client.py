"""Gemini image editing ("after" renders) via the generateContent REST API.

Kept as a thin httpx client on purpose: the model name churns, the payload
is stable, and this project needs exactly one operation — image in + prompt
in, edited image out.
"""

from __future__ import annotations

import base64

import httpx

from ..config import Config
from ..png import media_type
from . import PipelineError

_BASE = "https://generativelanguage.googleapis.com/v1beta/models"


class GeminiRenderer:
    def __init__(self, cfg: Config):
        self.cfg = cfg
        self._client = httpx.Client(timeout=120)

    def render_after(self, before_bytes: bytes, prompt: str, *, account: str) -> bytes:
        url = f"{_BASE}/{self.cfg.gemini_model}:generateContent"
        payload = {
            "contents": [
                {
                    "parts": [
                        {
                            "inline_data": {
                                "mime_type": media_type(before_bytes),
                                "data": base64.standard_b64encode(before_bytes).decode(),
                            }
                        },
                        {"text": prompt},
                    ]
                }
            ]
        }
        try:
            resp = self._client.post(
                url,
                json=payload,
                headers={"x-goog-api-key": self.cfg.gemini_api_key},
            )
        except httpx.HTTPError as e:
            raise PipelineError(f"gemini connection error: {e}") from e
        if resp.status_code != 200:
            raise PipelineError(
                f"gemini api error {resp.status_code}: {resp.text[:300]}"
            )
        body = resp.json()
        for candidate in body.get("candidates", []):
            for part in candidate.get("content", {}).get("parts", []):
                inline = part.get("inline_data") or part.get("inlineData")
                if inline and inline.get("data"):
                    return base64.standard_b64decode(inline["data"])
        raise PipelineError(
            "gemini returned no image (finishReason="
            + str(
                (body.get("candidates") or [{}])[0].get("finishReason", "unknown")
            )
            + ")"
        )
