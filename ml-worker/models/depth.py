import gc

import numpy as np
import torch
from PIL import Image
from transformers import pipeline


DEPTH_MODEL_ID = "depth-anything/Depth-Anything-V2-Small-hf"


def load_depth_model():
    device = "cuda" if torch.cuda.is_available() else "cpu"
    torch_dtype = torch.float16 if device == "cuda" else torch.float32

    return pipeline(
        "depth-estimation",
        model=DEPTH_MODEL_ID,
        device=device,
        torch_dtype=torch_dtype,
    )


def run_depth_inference(pipe, image_rgb: np.ndarray) -> np.ndarray:
    original_height, original_width = image_rgb.shape[:2]
    pil_image = Image.fromarray(image_rgb.astype(np.uint8), mode="RGB")

    result = pipe(pil_image)
    depth_image = result["depth"]
    depth_array = np.asarray(depth_image, dtype=np.float32)

    if depth_array.shape != (original_height, original_width):
        depth_image = depth_image.resize((original_width, original_height), Image.BILINEAR)
        depth_array = np.asarray(depth_image, dtype=np.float32)

    max_value = float(depth_array.max()) if depth_array.size else 0.0
    if max_value > 0:
        depth_array = depth_array / max_value
    else:
        depth_array = np.zeros((original_height, original_width), dtype=np.float32)

    return depth_array.astype(np.float32, copy=False)


def unload_model(model) -> None:
    del model
    gc.collect()
    torch.cuda.empty_cache()
