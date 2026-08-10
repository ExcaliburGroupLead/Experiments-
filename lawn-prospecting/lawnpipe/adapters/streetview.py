"""Google Street View Static + metadata.

The metadata endpoint is free and doubles as our geocoder: its pano location
is the street-facing point in front of the parcel, which is exactly what the
capture loop needs for GPS matching. Static images are billed per request.

Note: Street View imagery is used for SCORING ONLY. Printed door hangers use
the fresh-capture photo — Google's terms do not allow printing Street View
imagery on marketing material, and the plan's render base is the fresh photo
by design.
"""

from __future__ import annotations

import httpx

from ..config import Config
from . import PipelineError

_META_URL = "https://maps.googleapis.com/maps/api/streetview/metadata"
_IMG_URL = "https://maps.googleapis.com/maps/api/streetview"


class StreetViewImagery:
    def __init__(self, cfg: Config):
        self.cfg = cfg
        self._client = httpx.Client(timeout=30)

    def metadata(self, address: str, *, account: str) -> dict:
        try:
            resp = self._client.get(
                _META_URL,
                params={
                    "location": address,
                    "source": "outdoor",
                    "key": self.cfg.google_maps_api_key,
                },
            )
        except httpx.HTTPError as e:
            raise PipelineError(f"streetview metadata connection error: {e}") from e
        if resp.status_code != 200:
            raise PipelineError(f"streetview metadata http {resp.status_code}")
        body = resp.json()
        status = body.get("status")
        if status == "OK":
            loc = body.get("location") or {}
            return {
                "found": True,
                "capture_date": body.get("date"),  # "YYYY-MM"
                "lat": loc.get("lat"),
                "lon": loc.get("lng"),
            }
        if status in ("ZERO_RESULTS", "NOT_FOUND"):
            return {"found": False, "capture_date": None, "lat": None, "lon": None}
        raise PipelineError(f"streetview metadata status {status}")

    def image(self, address: str, *, account: str) -> bytes:
        try:
            resp = self._client.get(
                _IMG_URL,
                params={
                    "location": address,
                    "size": "640x640",
                    "source": "outdoor",
                    "return_error_code": "true",
                    "key": self.cfg.google_maps_api_key,
                },
            )
        except httpx.HTTPError as e:
            raise PipelineError(f"streetview image connection error: {e}") from e
        if resp.status_code != 200:
            raise PipelineError(f"streetview image http {resp.status_code}")
        return resp.content
