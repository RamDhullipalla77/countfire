from fastapi import FastAPI, UploadFile, File, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import StreamingResponse

from typing import List
import io
import cv2
import numpy as np

import os
import shutil
from processor import PDFProcessor

from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="CAD PDF Analyzer API")

PORT = int(os.getenv("PORT", 8091))
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")
PROCESSED_DIR = os.getenv("PROCESSED_DIR", "processed_pixels")

# Serve processed images
if not os.path.exists(PROCESSED_DIR):
    os.makedirs(PROCESSED_DIR)
app.mount("/images", StaticFiles(directory=PROCESSED_DIR), name="images")

# Enable CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("CORS_ORIGINS", "*")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if not os.path.exists(UPLOAD_DIR):
    os.makedirs(UPLOAD_DIR)

processor = PDFProcessor(output_dir=PROCESSED_DIR)


# In-memory storage for task status
tasks = {}

@app.get("/")
async def root():
    return {"message": "CAD PDF Analyzer API is running"}

@app.post("/upload")
async def upload_pdfs(files: List[UploadFile] = File(...)):
    results = []
    for file in files:
        file_path = os.path.join(UPLOAD_DIR, file.filename)
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        # Process PDF
        analysis_result = processor.process_pdf(file_path, file.filename)
        results.append({
            "filename": file.filename,
            "pages": len(analysis_result),
            "data": analysis_result
        })
        
    return {"status": "success", "results": results}

@app.get("/crop")
async def get_crop(img: str, x: int, y: int, w: int, h: int):
    # Sanitize image path - extract filename only to stay within processed dir
    image_filename = os.path.basename(img)
    full_path = os.path.join(PROCESSED_DIR, image_filename)
    
    if not os.path.exists(full_path):
        return StreamingResponse(io.BytesIO(), status_code=404)
        
    image = cv2.imread(full_path)
    if image is None:
        return StreamingResponse(io.BytesIO(), status_code=404)
        
    # Boundary check
    ih, iw = image.shape[:2]
    x1, y1 = max(0, x), max(0, y)
    x2, y2 = min(iw, x + w), min(ih, y + h)
    
    if x1 >= x2 or y1 >= y2:
        return StreamingResponse(io.BytesIO(), status_code=404)

    crop = image[y1:y2, x1:x2]
    _, buffer = cv2.imencode('.png', crop)
    return StreamingResponse(io.BytesIO(buffer.tobytes()), media_type="image/png")



@app.get("/task/{task_id}")
async def get_task_status(task_id: str):
    return tasks.get(task_id, {"status": "not_found"})

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=PORT)


