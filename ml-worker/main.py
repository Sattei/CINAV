import json
import os
import threading
from contextlib import asynccontextmanager

import redis
from fastapi import FastAPI, HTTPException

from worker.job_consumer import JobConsumer


REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379")


@asynccontextmanager
async def lifespan(_: FastAPI):
    consumer = JobConsumer(REDIS_URL)
    consumer_thread = threading.Thread(target=consumer.start, daemon=True)
    consumer_thread.start()
    yield


app = FastAPI(lifespan=lifespan)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/job/{job_id}")
def get_job(job_id: str):
    rdb = redis.from_url(REDIS_URL, decode_responses=False)

    status = rdb.get(f"cinav:job:{job_id}:status")
    if status is None:
        raise HTTPException(status_code=404, detail=f"job {job_id} not found")

    if isinstance(status, bytes):
        status = status.decode("utf-8")

    response = {
        "job_id": job_id,
        "status": status,
    }

    if status == "done":
        result = rdb.get(f"cinav:job:{job_id}:result")
        if result is not None:
            if isinstance(result, bytes):
                result = result.decode("utf-8")
            response["result"] = json.loads(result)

    return response
