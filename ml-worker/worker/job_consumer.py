import base64
import io
import json
import os
import traceback

import cv2
import redis

from analysis.pipeline import run_analysis_pipeline
from analysis.text_to_shot import text_to_shot_safe
from models.relight import params_to_lighting_prompt, run_ic_light
from models.segmentation import get_subject_mask_rembg, refine_mask


class JobConsumer:
    def __init__(self, redis_url: str):
        self.redis_url = redis_url
        self.rdb = redis.from_url(redis_url, decode_responses=False)

    def start(self):
        print("Job consumer started")

        while True:
            try:
                item = self.rdb.blpop("cinav:jobs", timeout=5)
                if item is None:
                    continue

                _, payload = item
                if isinstance(payload, bytes):
                    payload = payload.decode("utf-8")

                job = json.loads(payload)
                self._dispatch(job)
            except Exception as exc:
                print(f"Job consumer loop error: {exc}")
                traceback.print_exc()

    def _dispatch(self, job: dict):
        job_type = job.get("type")

        if job_type == "analysis":
            self._handle_analysis(job)
            return

        if job_type == "relight":
            self._handle_relight(job)
            return

        if job_type == "text_to_shot":
            self._handle_text_to_shot(job)
            return

        job_id = job.get("job_id", "unknown")
        message = f"unsupported job type: {job_type}"
        self._set_status(job_id, "error")
        self._set_result(job_id, {"error": message})
        print(message)

    def _handle_analysis(self, job: dict):
        job_id = job.get("job_id")

        try:
            self._set_status(job_id, "running")
            result = run_analysis_pipeline(job)
            # Store file paths so relight jobs can locate the current image.
            result["cur_path"] = job.get("cur_path")
            result["ref_path"] = job.get("ref_path")
            self._set_result(job_id, result)
            self._set_status(job_id, "done")
        except Exception as exc:
            print(f"Analysis job failed for {job_id}: {exc}")
            traceback.print_exc()
            self._set_status(job_id, "error")
            self._set_result(job_id, {"error": str(exc)})

    def _handle_relight(self, job: dict):
        job_id = job.get("job_id")
        try:
            self._set_status(job_id, "running")

            source_job_id = job["source_job_id"]
            result_bytes = self.rdb.get(f"cinav:job:{source_job_id}:result")
            if result_bytes is None:
                raise ValueError(f"Source job {source_job_id} result not found in Redis")

            source_result = json.loads(result_bytes)
            cur_path = source_result.get("cur_path")
            if not cur_path:
                raise ValueError(f"Source job {source_job_id} result missing cur_path")

            image_bgr = cv2.imread(cur_path)
            if image_bgr is None:
                raise ValueError(f"Could not read image at {cur_path}")
            image_rgb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)

            mask = refine_mask(get_subject_mask_rembg(image_rgb))

            relit_rgb = run_ic_light(
                image_rgb,
                mask,
                job["light_azimuth"],
                job["light_elevation"],
                job["color_temp_k"],
                job["intensity"],
            )

            from PIL import Image as PILImage
            relit_pil = PILImage.fromarray(relit_rgb)
            buf = io.BytesIO()
            relit_pil.save(buf, format="JPEG", quality=90)
            jpeg_bytes = buf.getvalue()

            relit_dir = f"/data/uploads/{job_id}"
            os.makedirs(relit_dir, exist_ok=True)
            relit_path = os.path.join(relit_dir, "relit.jpg")
            with open(relit_path, "wb") as f:
                f.write(jpeg_bytes)

            b64_str = base64.b64encode(jpeg_bytes).decode("utf-8")

            prompt_used = params_to_lighting_prompt(
                job["light_azimuth"],
                job["light_elevation"],
                job["color_temp_k"],
                job["intensity"],
            )

            self._set_result(job_id, {
                "relit_base64": b64_str,
                "prompt_used": prompt_used,
            })
            self._set_status(job_id, "done")

        except Exception as exc:
            print(f"Relight job failed for {job_id}: {exc}")
            traceback.print_exc()
            self._set_status(job_id, "error")
            self._set_result(job_id, {"error": str(exc)})

    def _handle_text_to_shot(self, job: dict):
        job_id = job.get("job_id")
        try:
            self._set_status(job_id, "running")
            description = job.get("description", "")
            result = text_to_shot_safe(description)
            self._set_result(job_id, result)
            self._set_status(job_id, "done")
        except Exception as exc:
            print(f"Text-to-shot job failed for {job_id}: {exc}")
            traceback.print_exc()
            self._set_status(job_id, "error")
            self._set_result(job_id, {"error": str(exc)})

    def _set_status(self, job_id: str, status: str):
        self.rdb.set(f"cinav:job:{job_id}:status", status)

    def _set_result(self, job_id: str, result: dict):
        self.rdb.setex(
            f"cinav:job:{job_id}:result",
            3600,
            json.dumps(result),
        )
