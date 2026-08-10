"""Claude vision calls: scoring, frame selection, render judging, copy, digest.

Uses the official Anthropic SDK with structured outputs
(output_config.format json_schema) so responses always parse. Server-side
refusal fallbacks are on by default (cfg.claude_fallbacks) — a safety-
classifier decline re-runs on Anthropic's recommended fallback model instead
of wedging the house; turn off with LAWNPIPE_CLAUDE_FALLBACKS=0.
"""

from __future__ import annotations

import json

import anthropic

from .. import prompts, schemas
from ..config import Config
from ..png import media_type
from . import PipelineError

_FALLBACK_BETA = "server-side-fallback-2026-07-01"


class ClaudeVision:
    def __init__(self, cfg: Config):
        self.cfg = cfg
        self.client = anthropic.Anthropic(api_key=cfg.anthropic_api_key)

    # -- plumbing -------------------------------------------------------------

    def _image_block(self, image_bytes: bytes) -> dict:
        import base64

        return {
            "type": "image",
            "source": {
                "type": "base64",
                "media_type": media_type(image_bytes),
                "data": base64.standard_b64encode(image_bytes).decode(),
            },
        }

    def _call(
        self,
        *,
        system: str,
        prompt: str,
        images: list[bytes],
        schema: dict | None,
        max_tokens: int = 2048,
    ):
        content: list[dict] = [self._image_block(b) for b in images]
        content.append({"type": "text", "text": prompt})
        kwargs: dict = {
            "model": self.cfg.claude_model,
            "max_tokens": max_tokens,
            "system": system,
            "messages": [{"role": "user", "content": content}],
        }
        if schema is not None:
            kwargs["output_config"] = {
                "format": {"type": "json_schema", "schema": schema}
            }
        try:
            if self.cfg.claude_fallbacks:
                response = self.client.beta.messages.create(
                    betas=[_FALLBACK_BETA], fallbacks="default", **kwargs
                )
            else:
                response = self.client.messages.create(**kwargs)
        except anthropic.APIStatusError as e:
            raise PipelineError(f"claude api error {e.status_code}: {e.message}") from e
        except anthropic.APIConnectionError as e:
            raise PipelineError(f"claude connection error: {e}") from e

        if response.stop_reason == "refusal":
            raise PipelineError("claude declined the request (stop_reason=refusal)")
        text = next((b.text for b in response.content if b.type == "text"), None)
        if text is None:
            raise PipelineError("claude returned no text content")
        return text

    def _json(self, **kw) -> dict:
        text = self._call(**kw)
        try:
            return json.loads(text)
        except ValueError as e:
            raise PipelineError(f"unparseable model JSON: {text[:200]!r}") from e

    # -- pipeline surface -----------------------------------------------------

    def score_image(self, image_bytes: bytes, *, account: str, address: str,
                    season: str, source: str) -> dict:
        return self._json(
            system=prompts.SCORER_SYSTEM,
            prompt=prompts.SCORER_PROMPT.format(
                address=address, season=season, source=source
            ),
            images=[image_bytes],
            schema=schemas.SCORE_SCHEMA,
        )

    def select_frame(self, frames: list[bytes], *, account: str, address: str) -> dict:
        return self._json(
            system=prompts.FRAME_SELECT_SYSTEM,
            prompt=prompts.FRAME_SELECT_PROMPT.format(n=len(frames), address=address),
            images=frames,
            schema=schemas.FRAME_SELECT_SCHEMA,
        )

    def judge_render(self, before: bytes, after: bytes, *, account: str) -> dict:
        return self._json(
            system=prompts.JUDGE_SYSTEM,
            prompt=prompts.JUDGE_PROMPT,
            images=[before, after],
            schema=schemas.JUDGE_SCHEMA,
        )

    def write_copy(self, *, account: str, issues: list[str], tier: str,
                   price_display: str) -> dict:
        return self._json(
            system=prompts.COPY_SYSTEM,
            prompt=prompts.COPY_PROMPT.format(
                issues=", ".join(issues) or "general neglect",
                tier=tier,
                price=price_display,
            ),
            images=[],
            schema=schemas.COPY_SCHEMA,
        )

    def summarize_exceptions(self, exceptions_json: str) -> str:
        return self._call(
            system=prompts.DIGEST_SYSTEM,
            prompt=prompts.DIGEST_PROMPT.format(exceptions_json=exceptions_json),
            images=[],
            schema=None,
            max_tokens=1500,
        )
