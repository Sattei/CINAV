import io

import cv2
import numpy as np
from PIL import Image
from rembg import new_session, remove


def get_subject_mask_rembg(image_rgb: np.ndarray) -> np.ndarray:
    """
    Returns binary mask (uint8, 0 or 255) of the subject using rembg RMBG-1.4.
    Runs on CPU intentionally — do not move to CUDA.
    """
    image_pil = Image.fromarray(image_rgb.astype(np.uint8), mode="RGB")
    session = new_session("isnet-general-use")
    result_bytes = remove(_pil_to_bytes(image_pil), session=session)
    result = Image.open(io.BytesIO(result_bytes)).convert("RGBA")
    alpha = np.array(result, dtype=np.uint8)[:, :, 3]
    mask = (alpha > 128).astype(np.uint8) * 255
    return mask


def refine_mask(mask: np.ndarray) -> np.ndarray:
    """Remove small noise blobs and fill holes in the mask."""
    close_kernel = np.ones((5, 5), dtype=np.uint8)
    open_kernel = np.ones((3, 3), dtype=np.uint8)

    refined = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, close_kernel, iterations=2)
    refined = cv2.morphologyEx(refined, cv2.MORPH_OPEN, open_kernel, iterations=1)
    return refined.astype(np.uint8, copy=False)


def _pil_to_bytes(image_pil: Image.Image) -> bytes:
    buffer = io.BytesIO()
    image_pil.save(buffer, format="PNG")
    return buffer.getvalue()
