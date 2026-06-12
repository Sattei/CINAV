import gc

import numpy as np
import torch
from PIL import Image
from diffusers import StableDiffusionPipeline


def params_to_lighting_prompt(
    azimuth: float,
    elevation: float,
    color_temp_k: float,
    intensity: float,
) -> str:
    if (315 <= azimuth <= 360) or (0 <= azimuth < 45):
        direction = "front lighting"
    elif 45 <= azimuth < 135:
        direction = "left side lighting"
    elif 135 <= azimuth < 225:
        direction = "back lighting, backlit"
    else:
        direction = "right side lighting"

    if elevation > 60:
        elevation_str = "top-down overhead light"
    elif elevation > 30:
        elevation_str = "elevated key light"
    else:
        elevation_str = "low angle light"

    if color_temp_k < 3200:
        warmth = "warm tungsten orange glow"
    elif color_temp_k < 4500:
        warmth = "warm white light"
    elif color_temp_k < 6000:
        warmth = "neutral daylight"
    else:
        warmth = "cool blue daylight"

    if intensity > 0.8:
        contrast = "high contrast"
    elif intensity > 0.5:
        contrast = "medium contrast"
    else:
        contrast = "low contrast flat lighting"

    return f"{direction}, {elevation_str}, {warmth}, {contrast}, cinematic lighting"


def run_ic_light(
    image_rgb: np.ndarray,
    subject_mask: np.ndarray,
    azimuth: float,
    elevation: float,
    color_temp_k: float,
    intensity: float,
) -> np.ndarray:
    orig_h, orig_w = image_rgb.shape[:2]

    fg_pil = Image.fromarray(image_rgb).resize((512, 512), Image.LANCZOS)
    mask_pil = Image.fromarray(subject_mask).resize((512, 512), Image.NEAREST)

    prompt = params_to_lighting_prompt(azimuth, elevation, color_temp_k, intensity)

    dtype = torch.float16 if torch.cuda.is_available() else torch.float32
    device = "cuda" if torch.cuda.is_available() else "cpu"

    pipe = None
    try:
        pipe = StableDiffusionPipeline.from_pretrained(
            "lllyasviel/ic-light",
            torch_dtype=dtype,
            safety_checker=None,
        ).to(device)
        pipe.enable_attention_slicing()

        result = pipe(
            prompt=prompt,
            image=fg_pil,
            mask_image=mask_pil,
            num_inference_steps=20,
            guidance_scale=1.5,
            width=512,
            height=512,
        ).images[0]

        del pipe
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()

        result_resized = result.resize((orig_w, orig_h), Image.LANCZOS)
        return np.array(result_resized.convert("RGB"))

    except torch.cuda.OutOfMemoryError:
        if pipe is not None:
            del pipe
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
        raise RuntimeError(
            "OOM: Insufficient VRAM for IC-Light. Close other GPU processes and retry."
        )
