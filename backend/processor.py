import fitz  # PyMuPDF
import cv2
import numpy as np
from PIL import Image
import io
import os

class PDFProcessor:
    def __init__(self, output_dir="processed_pixels"):
        self.output_dir = output_dir
        if not os.path.exists(output_dir):
            os.makedirs(output_dir)

    def process_pdf(self, file_path, filename):
        """
        Processes a multi-page PDF, rendering each page to a high-resolution image
        to 'understand every pixel'.
        """
        doc = fitz.open(file_path)
        results = []

        for page_num in range(len(doc)):
            page = doc.load_page(page_num)
            
            # High resolution for CAD (300 DPI)
            zoom = 4  # zoom factor
            mat = fitz.Matrix(zoom, zoom)
            pix = page.get_pixmap(matrix=mat)
            
            img_filename = f"{filename}_page_{page_num+1}.png"
            img_path = os.path.join(self.output_dir, img_filename)
            pix.save(img_path)
            
            # Basic pixel analysis (e.g., density, color distribution)
            analysis = self.analyze_pixels(img_path)
            
            results.append({
                "page": page_num + 1,
                "image_path": img_path,
                "analysis": analysis
            })
            
        return results


    def analyze_pixels(self, image_path):
        """
        Heavy pixel-level component analysis of the rendered CAD drawing.
        Extracts all discrete segments (contours) and their bounding boxes.
        """
        img = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)
        if img is None:
            return {"error": "Could not read image"}
            
        color_img = cv2.imread(image_path) # For drawing bound boxes

        total_pixels = img.size
        ink_pixels = np.sum(img < 200)
        density = (ink_pixels / total_pixels) * 100

        # Enhance image for exhaustive detection
        # Use adaptive thresholding to catch even thin/faint lines
        thresh = cv2.adaptiveThreshold(img, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
                                       cv2.THRESH_BINARY_INV, 11, 2)
        
        # Find ALL contours (RETR_LIST), not just external ones
        contours, hierarchy = cv2.findContours(thresh, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)

        
        segments = []
        for i, cnt in enumerate(contours):
            # Capture every single segment, even micro-pixels
            area = cv2.contourArea(cnt)
            x, y, w, h = cv2.boundingRect(cnt)
            
            # Draw bounding box (maybe thinner for small ones)
            cv2.rectangle(color_img, (x, y), (x+w, y+h), (0, 0, 255), 1)
            
            segments.append({
                "id": i,
                "x": x,
                "y": y,
                "w": w,
                "h": h,
                "area": float(area),
                "aspect_ratio": round(w / float(h), 2) if h > 0 else 0
            })


        annotated_filename = os.path.basename(image_path).replace(".png", "_annotated.png")
        annotated_path = os.path.join(self.output_dir, annotated_filename)
        cv2.imwrite(annotated_path, color_img)

        # Use cv2.matchShapes for scale and rotation invariant similarity
        self.assign_groups(segments, contours)

        return {
            "ink_density": round(density, 2),
            "total_segments_found": len(segments),
            "resolution": f"{img.shape[1]}x{img.shape[0]}",
            "annotated_image_path": annotated_path,
            "segments": segments
        }

    def assign_groups(self, segments, contours, threshold=0.08):
        """
        Clustering segments based on shape similarity using cv2.matchShapes.
        CONTOURS_MATCH_I1 is invariant to translation, scale, and rotation.
        """
        if not segments: return
        
        # Filter for meaningful objects (avoid noise)
        valid_indices = [i for i, s in enumerate(segments) if s['area'] > 25]
        
        group_counter = 1
        for i in valid_indices:
            if "group_id" in segments[i]: continue
            
            segments[i]["group_id"] = group_counter
            cnt1 = contours[segments[i]['id']]
            
            for j in valid_indices:
                if i == j: continue
                if "group_id" in segments[j]: continue
                
                cnt2 = contours[segments[j]['id']]
                # Shape matching (Lower is better)
                dist = cv2.matchShapes(cnt1, cnt2, cv2.CONTOURS_MATCH_I1, 0.0)
                
                # Check aspect ratio similarity as a secondary check if needed
                # But user asked for size differ, so we rely mainly on shape
                if dist < threshold:
                    segments[j]["group_id"] = group_counter
            
            group_counter += 1
        
        # Assign 0 for unique/non-grouped items
        for s in segments:
            if "group_id" not in s:
                s["group_id"] = 0

