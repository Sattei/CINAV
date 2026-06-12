import base64
import io
import json

import anthropic
import numpy as np
from PIL import Image


DEFAULT_QUALITATIVE_LABELS = {
    "mood": "neutral",
    "lighting_style": "unknown",
    "shadow_quality": "medium",
    "scene_type": "unknown",
    "time_of_day": "unknown",
}

QUALITATIVE_PROMPT = """Analyze this cinematography image. Respond with ONLY a valid JSON object, no other text:
{
  "mood": "<one of: warm/cool/neutral/dramatic/flat>",
  "lighting_style": "<one of: backlit/sidelit/frontlit/rembrandt/butterfly/split/unknown>",
  "shadow_quality": "<one of: soft/medium/hard>",
  "scene_type": "<one of: interior/exterior/studio/mixed>",
  "time_of_day": "<one of: golden_hour/midday/blue_hour/night/artificial/unknown>"
}"""


def get_qualitative_labels(image_rgb: np.ndarray) -> dict:
    """
    Calls Claude Vision API to get qualitative cinematography labels.
    Returns dict with keys: mood, lighting_style, shadow_quality, scene_type, time_of_day
    """
    image_bytes = _encode_image_to_jpeg_bytes(image_rgb)
    image_base64 = base64.b64encode(image_bytes).decode("utf-8")

    client = anthropic.Anthropic()
    response = client.messages.create(
        model="claude-opus-4-6",
        max_tokens=300,
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": "image/jpeg",
                            "data": image_base64,
                        },
                    },
                    {
                        "type": "text",
                        "text": QUALITATIVE_PROMPT,
                    },
                ],
            }
        ],
    )

    response_text = response.content[0].text

    try:
        parsed = json.loads(response_text)
    except json.JSONDecodeError:
        return DEFAULT_QUALITATIVE_LABELS.copy()

    result = DEFAULT_QUALITATIVE_LABELS.copy()
    for key in result:
        value = parsed.get(key)
        if isinstance(value, str) and value:
            result[key] = value

    return result


def get_qualitative_labels_safe(image_rgb: np.ndarray) -> dict:
    """Wrapper with error handling — never raises, always returns a dict."""
    try:
        return get_qualitative_labels(image_rgb)
    except Exception as exc:
        print(f"[qualitative] Claude Vision failed: {exc}")
        return DEFAULT_QUALITATIVE_LABELS.copy()


def _encode_image_to_jpeg_bytes(image_rgb: np.ndarray) -> bytes:
    image = Image.fromarray(image_rgb.astype(np.uint8), mode="RGB")
    image = _resize_for_api(image)

    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=85)
    return buffer.getvalue()


def _resize_for_api(image: Image.Image) -> Image.Image:
    width, height = image.size
    longest_dimension = max(width, height)
    if longest_dimension <= 1920:
        return image

    scale = 1920 / longest_dimension
    resized_width = max(1, int(round(width * scale)))
    resized_height = max(1, int(round(height * scale)))
    return image.resize((resized_width, resized_height), Image.Resampling.LANCZOS)
