from __future__ import annotations
from typing import Any

import numpy as np
import torch
from PIL import Image

from models.depth import load_depth_model, run_depth_inference, unload_model
from models.segmentation import get_subject_mask_rembg, refine_mask
from analysis.qualitative import get_qualitative_labels_safe


def run_analysis_pipeline(job: dict) -> dict:
    ref_img = _load_image(job["ref_path"])
    cur_img = _load_image(job["cur_path"])

    print("[pipeline] Stage 1: depth inference starting")
    depth_model = load_depth_model()
    try:
        ref_depth = run_depth_inference(depth_model, ref_img)
        cur_depth = run_depth_inference(depth_model, cur_img)
    finally:
        unload_model(depth_model)
        print("[pipeline] Depth done. VRAM freed.")
        _log_vram("after_depth")

    print("[pipeline] Stage 2: segmentation on CPU")
    ref_mask = _build_subject_mask(ref_img, "reference")
    cur_mask = _build_subject_mask(cur_img, "current")
    print(f"[pipeline] Segmentation done. ref_mask coverage: {ref_mask.mean() / 255:.2%}")
    _log_vram("after_mask")

    print("[pipeline] Stage 3: profile estimation")
    reference_profile = _build_scene_profile(ref_img, ref_depth, ref_mask)
    current_profile = _build_scene_profile(cur_img, cur_depth, cur_mask)
    _log_vram("after_profile_estimation")

    print("[pipeline] Stage 4: qualitative labels")
    ref_qualitative = get_qualitative_labels_safe(ref_img)
    cur_qualitative = get_qualitative_labels_safe(cur_img)
    print("[pipeline] Qualitative labels done.")

    reference_profile.update(ref_qualitative)
    current_profile.update(cur_qualitative)

    return {
        "reference": reference_profile,
        "current": current_profile,
        "heatmap_base64": None,
    }


def _load_image(path: str) -> np.ndarray:
    image = Image.open(path).convert("RGB")
    return np.asarray(image, dtype=np.uint8)


def _brightness_threshold_mask(image_rgb: np.ndarray) -> np.ndarray:
    grayscale = image_rgb.astype(np.float32).mean(axis=2) / 255.0
    threshold = max(0.55, float(grayscale.mean()))
    return ((grayscale >= threshold).astype(np.uint8) * 255)


def _build_subject_mask(image_rgb: np.ndarray, label: str) -> np.ndarray:
    fallback_mask = _brightness_threshold_mask(image_rgb)

    try:
        mask = refine_mask(get_subject_mask_rembg(image_rgb))
    except Exception as exc:
        print(f"[pipeline] Warning: rembg failed for {label}; using brightness fallback. error={exc}")
        return fallback_mask

    if float(mask.mean()) < 5:
        print(f"[pipeline] Warning: rembg mask nearly empty for {label}; using brightness fallback.")
        return fallback_mask

    return mask


def _build_scene_profile(image_rgb: np.ndarray, depth_map: np.ndarray, mask: np.ndarray) -> dict[str, Any]:
    geometry = estimate_camera_geometry(depth_map, mask)
    lighting = _estimate_lighting(image_rgb, mask)
    color_temp = _estimate_color_temperature(image_rgb, mask)
    intensity = _estimate_intensity(image_rgb, mask)
    shadow_hardness = _estimate_shadow_hardness(image_rgb, mask)

    return {
        "light_azimuth": lighting["light_azimuth"],
        "light_elevation": lighting["light_elevation"],
        "color_temp_k": color_temp,
        "intensity": intensity,
        "shadow_hardness": shadow_hardness,
        "camera_height_angle": geometry["camera_height_angle"],
        "focal_length_equiv": geometry["focal_length_equiv"],
        "mood": "neutral",
        "lighting_style": "unknown",
        "shadow_quality": "medium",
        "scene_type": "unknown",
        "time_of_day": "unknown",
    }


def estimate_camera_geometry(depth_map: np.ndarray, mask: np.ndarray) -> dict[str, Any]:
    mask_float = (mask.astype(np.float32) / 255.0).clip(0.0, 1.0)
    weighted_depth = depth_map * mask_float
    if float(mask_float.sum()) > 0:
        depth_mean = float(weighted_depth.sum() / mask_float.sum())
    else:
        depth_mean = float(depth_map.mean())

    top_mean = float(depth_map[: max(1, depth_map.shape[0] // 3), :].mean())
    bottom_mean = float(depth_map[depth_map.shape[0] * 2 // 3 :, :].mean())
    vertical_delta = bottom_mean - top_mean

    camera_height_angle = np.clip(vertical_delta * 45.0, -15.0, 15.0)
    focal_length_equiv = int(np.clip(round(24 + depth_mean * 50), 24, 85))

    return {
        "camera_height_angle": round(float(camera_height_angle), 1),
        "focal_length_equiv": focal_length_equiv,
    }


def _estimate_lighting(image_rgb: np.ndarray, mask: np.ndarray) -> dict[str, float]:
    grayscale = image_rgb.astype(np.float32).mean(axis=2) / 255.0
    mask_float = np.maximum(mask.astype(np.float32) / 255.0, 0.25)
    weighted = grayscale * mask_float

    height, width = grayscale.shape
    x_coords = np.linspace(-1.0, 1.0, width, dtype=np.float32)
    y_coords = np.linspace(1.0, -1.0, height, dtype=np.float32)
    x_grid = np.broadcast_to(x_coords, (height, width))
    y_grid = np.broadcast_to(y_coords[:, None], (height, width))

    total = float(weighted.sum())
    if total <= 0:
        return {"light_azimuth": 0.0, "light_elevation": 0.0}

    x_center = float((weighted * x_grid).sum() / total)
    y_center = float((weighted * y_grid).sum() / total)

    light_azimuth = np.clip(x_center * 90.0, -90.0, 90.0)
    light_elevation = np.clip((y_center + 1.0) * 30.0, 0.0, 90.0)

    return {
        "light_azimuth": round(float(light_azimuth), 1),
        "light_elevation": round(float(light_elevation), 1),
    }


def _estimate_color_temperature(image_rgb: np.ndarray, mask: np.ndarray) -> float:
    pixels = image_rgb.reshape(-1, 3).astype(np.float32)
    mask_flat = mask.reshape(-1) > 0
    if mask_flat.any():
        pixels = pixels[mask_flat]

    if pixels.size == 0:
        return 4500.0

    channel_mean = pixels.mean(axis=0) / 255.0
    red_blue_ratio = float(channel_mean[0] / max(channel_mean[2], 1e-6))
    estimated = 4500.0 + (1.0 - red_blue_ratio) * 2500.0
    return round(float(np.clip(estimated, 2500.0, 7500.0)), 1)


def _estimate_intensity(image_rgb: np.ndarray, mask: np.ndarray) -> float:
    grayscale = image_rgb.astype(np.float32).mean(axis=2) / 255.0
    masked = grayscale[mask > 0]
    if masked.size == 0:
        masked = grayscale.reshape(-1)
    return round(float(np.clip(masked.mean(), 0.0, 1.0)), 2)


def _estimate_shadow_hardness(image_rgb: np.ndarray, mask: np.ndarray) -> float:
    grayscale = image_rgb.astype(np.float32).mean(axis=2) / 255.0
    grad_y, grad_x = np.gradient(grayscale)
    gradient_magnitude = np.sqrt(grad_x**2 + grad_y**2)
    masked = gradient_magnitude[mask > 0]
    if masked.size == 0:
        masked = gradient_magnitude.reshape(-1)
    hardness = np.clip(masked.mean() * 6.0, 0.0, 1.0)
    return round(float(hardness), 2)


def _log_vram(stage: str) -> None:
    if torch.cuda.is_available():
        allocated_gb = torch.cuda.memory_allocated() / 1024**3
        print(f"[pipeline] VRAM {stage}: {allocated_gb:.3f} GB")
        return

    print(f"[pipeline] VRAM {stage}: CUDA unavailable (0.000 GB)")
