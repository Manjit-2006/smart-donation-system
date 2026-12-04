# task 3 - use yolo26 model  to object detection


from ultralytics import YOLO
import os
import json
from collections import defaultdict

# ----------------------------------
# 1. PROJECT PATHS
# ----------------------------------

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
IMAGE_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "images"))
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
DETECTED_DIR = os.path.join(OUTPUT_DIR, "detected_images")

os.makedirs(DETECTED_DIR, exist_ok=True)

# ----------------------------------
# 2. LOAD YOLO MODEL
# ----------------------------------

MODEL_PATH = "yolo26n-seg.pt"

model = YOLO(MODEL_PATH)

# ----------------------------------
# 3. ALLOWED PRETRAINED CLASSES
# ----------------------------------
# These are COCO class names, not custom clothing classes.

ALLOWED_OBJECTS = {
    "book",
    "backpack",
    "handbag",
    "suitcase",
    "teddy bear",
    "bottle",
    "cup",
    "bowl",
    "banana",
    "apple",
    "sandwich",
    "orange",
    "carrot",
    "cake",
    "chair",
    "couch",
    "bed",
    "laptop",
    "cell phone",
    "tv",
    "umbrella",
    "tie",
    "sports ball",
    "vase",
    "scissors",
    "toothbrush"
}

# ----------------------------------
# 4. DETECTION SETTINGS
# ----------------------------------

CONFIDENCE_THRESHOLD = 0.40

# ----------------------------------
# 5. DETECT OBJECTS
# ----------------------------------

def detect_objects(image_path):

    if not os.path.isfile(image_path):
        return {
            "success": False,
            "image": os.path.basename(image_path),
            "error": "Image file not found",
            "total_objects": 0,
            "objects": []
        }

    # Run inference and save annotated image.
    results = model.predict(
        source=image_path,
        conf=CONFIDENCE_THRESHOLD,
        save=True,
        project=OUTPUT_DIR,
        name="detected_images",
        exist_ok=True,
        verbose=False
    )

    object_counts = defaultdict(int)
    confidence_scores = defaultdict(list)
    all_predictions = []

    for result in results:
        for box in result.boxes:
            class_id = int(box.cls[0].item())
            object_name = model.names[class_id].lower()
            confidence = float(box.conf[0].item()) * 100

            # Record every model prediction for debugging.
            all_predictions.append({
                "object_name": object_name,
                "confidence": round(confidence, 2)
            })

            # Keep only supported donation categories.
            if object_name in ALLOWED_OBJECTS:
                object_counts[object_name] += 1
                confidence_scores[object_name].append(confidence)

    detected_objects = []

    for object_name, quantity in sorted(object_counts.items()):

        scores = confidence_scores[object_name]

        detected_objects.append({
            "object_name": object_name,
            "quantity": quantity,
            "confidence": round(
                sum(scores) / len(scores), 2
            )
        })

    return {
        "success": True,
        "image": os.path.basename(image_path),
        "detection_status": (
            "objects_detected"
            if detected_objects
            else "no_allowed_objects_detected"
        ),
        "total_objects": sum(
            item["quantity"] for item in detected_objects
        ),
        "objects": detected_objects,
        "debug_predictions": all_predictions
    }

# ----------------------------------
# 6. PROCESS ALL IMAGES
# ----------------------------------

def process_all_images():

    if not os.path.isdir(IMAGE_DIR):
        print(f"Images folder not found: {IMAGE_DIR}")
        return

    image_extensions = (
        ".jpg", ".jpeg", ".png", ".bmp", ".webp"
    )

    image_files = sorted([
        file for file in os.listdir(IMAGE_DIR)
        if file.lower().endswith(image_extensions)
        and not file.lower().endswith("_detected.jpg")
    ])

    if not image_files:
        print(f"No images found in: {IMAGE_DIR}")
        return

    all_results = []

    print("Supported model classes:", len(model.names))
    print("Confidence threshold:", CONFIDENCE_THRESHOLD)
    print("Total images:", len(image_files))

    for image_file in image_files:

        image_path = os.path.join(IMAGE_DIR, image_file)

        print(f"\nProcessing: {image_file}")

        result = detect_objects(image_path)
        all_results.append(result)

        print(json.dumps(result, indent=4))

    # Save JSON results.
    json_path = os.path.join(
        OUTPUT_DIR,
        "donation_detection_results.json"
    )

    with open(json_path, "w", encoding="utf-8") as file:
        json.dump(all_results, file, indent=4)

    print("\n----------------------------------")
    print("Processing completed!")
    print("JSON results:", json_path)
    print("Annotated images:", DETECTED_DIR)


# ----------------------------------
# 7. RUN
# ----------------------------------

if __name__ == "__main__":
    process_all_images()
