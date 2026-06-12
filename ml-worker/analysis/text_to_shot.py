import json

import anthropic

DEFAULT_PROFILE: dict = {
    "light_azimuth": 45.0,
    "light_elevation": 35.0,
    "color_temp_k": 5500.0,
    "intensity": 0.6,
    "shadow_hardness": 0.5,
    "camera_height_angle": 0.0,
    "focal_length_equiv": 50,
    "mood": "neutral",
    "lighting_style": "frontlit",
    "scene_type": "studio",
    "reasoning": "Could not parse description, using defaults.",
}

_VALID_FOCAL_LENGTHS = {24, 35, 50, 85, 135}

_SYSTEM_PROMPT = (
    "You are a cinematography expert who converts scene descriptions into "
    "precise lighting and camera parameter specifications."
)

_REQUIRED_KEYS = {
    "light_azimuth",
    "light_elevation",
    "color_temp_k",
    "intensity",
    "shadow_hardness",
    "camera_height_angle",
    "focal_length_equiv",
    "mood",
    "lighting_style",
    "scene_type",
    "reasoning",
}


def text_to_shot(description: str) -> dict:
    client = anthropic.Anthropic()

    user_content = f"""Convert this cinematography description into specific parameters.
Description: "{description}"

Respond with ONLY a valid JSON object, nothing else:
{{
  "light_azimuth": <float 0-360, where 0=front, 90=left, 180=back, 270=right>,
  "light_elevation": <float 0-90, where 0=horizon, 90=overhead>,
  "color_temp_k": <float 2000-12000>,
  "intensity": <float 0.0-1.0>,
  "shadow_hardness": <float 0.0-1.0, where 0=very soft, 1=very hard>,
  "camera_height_angle": <float -45 to 45, negative=low angle looking up, positive=high angle looking down>,
  "focal_length_equiv": <one of: 24, 35, 50, 85, 135>,
  "mood": "<warm|cool|neutral|dramatic|flat>",
  "lighting_style": "<backlit|sidelit|frontlit|rembrandt|butterfly|split>",
  "scene_type": "<interior|exterior|studio|mixed>",
  "reasoning": "<one sentence explaining key choices>"
}}"""

    response = client.messages.create(
        model="claude-opus-4-6",
        max_tokens=500,
        system=_SYSTEM_PROMPT,
        messages=[{"role": "user", "content": user_content}],
    )

    raw = response.content[0].text.strip()

    # Strip markdown code fences if Claude wraps the JSON
    if raw.startswith("```"):
        lines = raw.splitlines()
        inner = lines[1:-1] if lines and lines[-1].strip() == "```" else lines[1:]
        raw = "\n".join(inner).strip()

    parsed = json.loads(raw)

    missing = _REQUIRED_KEYS - set(parsed.keys())
    if missing:
        raise ValueError(f"Response missing required keys: {missing}")

    # Clamp all numeric fields to valid ranges
    parsed["light_azimuth"] = float(max(0.0, min(360.0, float(parsed["light_azimuth"]))))
    parsed["light_elevation"] = float(max(0.0, min(90.0, float(parsed["light_elevation"]))))
    parsed["color_temp_k"] = float(max(2000.0, min(12000.0, float(parsed["color_temp_k"]))))
    parsed["intensity"] = float(max(0.0, min(1.0, float(parsed["intensity"]))))
    parsed["shadow_hardness"] = float(max(0.0, min(1.0, float(parsed["shadow_hardness"]))))
    parsed["camera_height_angle"] = float(max(-45.0, min(45.0, float(parsed["camera_height_angle"]))))

    fl = int(round(float(parsed["focal_length_equiv"])))
    parsed["focal_length_equiv"] = min(_VALID_FOCAL_LENGTHS, key=lambda x: abs(x - fl))

    return parsed


def text_to_shot_safe(description: str) -> dict:
    try:
        return text_to_shot(description)
    except Exception as exc:
        print(f"[text_to_shot] Claude failed: {exc}")
        return DEFAULT_PROFILE.copy()
