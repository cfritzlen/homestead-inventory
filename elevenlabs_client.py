"""ElevenLabs client for the homestead scripts.

Usage:
    from elevenlabs_client import client

The key lives in .env next to this file (gitignored) as ELEVENLABS_API_KEY.
It is loaded into the environment here, before the SDK reads it. A value
already set in the environment (e.g. a GitHub Actions secret) wins.
Server-side only: never ship the key to a browser page.
"""

import os

from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

from elevenlabs.client import ElevenLabs  # noqa: E402

if not os.environ.get("ELEVENLABS_API_KEY"):
    raise RuntimeError("ELEVENLABS_API_KEY is not set (expected in .env or the environment)")

client = ElevenLabs()
