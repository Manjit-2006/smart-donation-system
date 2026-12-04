
import json
import torch
from pathlib import Path
from collections import Counter
from PIL import Image, ImageDraw, ImageFont, ImageOps
from transformers import AutoProcessor, AutoModelForCausalLM


# ==========================================
# 1. CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent
IMAGE_DIR = BASE_DIR.parent / "images"
OUTPUT_DIR = BASE_DIR / "output" / "florence2"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

MODEL_NAME = "microsoft/Florence-2-base"

IMAGE_EXTENSIONS = {
    ".jpg", ".jpeg", ".png", ".webp", ".bmp"
}

MAX_NEW_TOKENS = 1024
NUM_BEAMS = 3

# Remove only highly overlapping, same-label duplicate boxes.
# Set to None to disable duplicate filtering.
DUPLICATE_IOU_THRESHOLD = 0.90

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

if DEVICE == "cuda":
    torch.backends.cuda.matmul.allow_tf32 = True

print("Device:", DEVICE)
print("Loading Florence-2...")


# ==========================================
# 2. LOAD MODEL ONCE
# ==========================================

processor = AutoProcessor.from_pretrained(
    MODEL_NAME,
    trust_remote_code=True
)

model = AutoModelForCausalLM.from_pretrained(
    MODEL_NAME,
    trust_remote_code=True,
    torch_dtype=(
        torch.float16 if DEVICE == "cuda"
        else torch.float32
    )
).to(DEVICE)

model.eval()

TASK_PROMPT = "<OD>"

print("Florence-2 loaded successfully!")


# ==========================================
# 3. BOX UTILITIES
# ==========================================

def calculate_iou(box1, box2):
    """Calculate intersection over union of two boxes."""

    x1 = max(box1[0], box2[0])
    y1 = max(box1[1], box2[1])
    x2 = min(box1[2], box2[2])
    y2 = min(box1[3], box2[3])

    intersection = (
        max(0, x2 - x1) * max(0, y2 - y1)
    )

    area1 = (
        max(0, box1[2] - box1[0])
        * max(0, box1[3] - box1[1])
    )

    area2 = (
        max(0, box2[2] - box2[0])
        * max(0, box2[3] - box2[1])
    )

    union = area1 + area2 - intersection

    return intersection / union if union > 0 else 0.0


def remove_duplicate_boxes(detections):
    """
    Remove near-identical boxes with the same label.
    This is deliberately conservative to avoid removing
    separate objects that overlap.
    """

    if DUPLICATE_IOU_THRESHOLD is None:
        return detections

    kept = []

    # Compare boxes only when their labels match.
    for detection in detections:
        duplicate = False

        for existing in kept:
            if detection["name"] != existing["name"]:
                continue

            if calculate_iou(
                detection["box"], existing["box"]
            ) >= DUPLICATE_IOU_THRESHOLD:
                duplicate = True
                break

        if not duplicate:
            kept.append(detection)

    return kept


# ==========================================
# 4. DETECT OBJECTS IN ONE IMAGE
# ==========================================

def detect_objects(image_path):

    print(f"\nProcessing: {image_path.name}")

    # Correct image orientation and load safely.
    with Image.open(image_path) as source:
        image = ImageOps.exif_transpose(source).convert("RGB")

    width, height = image.size

    inputs = processor(
        text=TASK_PROMPT,
        images=image,
        return_tensors="pt"
    )

    # Move tensor inputs to the selected device.
    inputs = {
        key: value.to(DEVICE)
        if isinstance(value, torch.Tensor)
        else value
        for key, value in inputs.items()
    }

    # Inference mode reduces memory overhead.
    with torch.inference_mode():
        generated_ids = model.generate(
            input_ids=inputs["input_ids"],
            pixel_values=inputs["pixel_values"],
            max_new_tokens=MAX_NEW_TOKENS,
            num_beams=NUM_BEAMS,
            do_sample=False
        )

    generated_text = processor.batch_decode(
        generated_ids,
        skip_special_tokens=False
    )[0]

    parsed = processor.post_process_generation(
        generated_text,
        task=TASK_PROMPT,
        image_size=(width, height)
    )

    predictions = parsed.get(TASK_PROMPT, {})

    boxes = predictions.get("bboxes") or []
    labels = predictions.get("labels") or []

    if len(boxes) != len(labels):
        raise ValueError(
            f"Mismatch between boxes ({len(boxes)}) "
            f"and labels ({len(labels)})"
        )

    detections = []

    for box, label in zip(boxes, labels):

        if len(box) != 4:
            continue

        x1, y1, x2, y2 = map(float, box)

        # Clamp coordinates to the image boundaries.
        x1 = max(0, min(width, x1))
        y1 = max(0, min(height, y1))
        x2 = max(0, min(width, x2))
        y2 = max(0, min(height, y2))

        # Ignore invalid or zero-area boxes.
        if x2 <= x1 or y2 <= y1:
            continue

        detections.append({
            "name": str(label).strip(),
            "box": [
                round(x1, 2),
                round(y1, 2),
                round(x2, 2),
                round(y2, 2)
            ]
        })

    # Deduplicate highly overlapping boxes of the same label.
    detections = remove_duplicate_boxes(detections)

    # ======================================
    # 5. COUNT OBJECTS
    # ======================================

    counts = Counter(
        detection["name"] for detection in detections
    )

    objects = [
        {
            "name": name,
            "quantity": quantity
        }
        for name, quantity in sorted(counts.items())
    ]

    # ======================================
    # 6. ANNOTATE IMAGE
    # ======================================

    annotated = image.copy()
    draw = ImageDraw.Draw(annotated)

    try:
        font = ImageFont.truetype("arial.ttf", 18)
    except OSError:
        font = ImageFont.load_default()

    for detection in detections:

        x1, y1, x2, y2 = detection["box"]
        name = detection["name"]

        draw.rectangle(
            (x1, y1, x2, y2),
            outline="lime",
            width=3
        )

        text_y = max(0, y1 - 24)

        draw.text(
            (x1, text_y),
            name,
            fill="lime",
            font=font,
            stroke_width=2,
            stroke_fill="black"
        )

    # ======================================
    # 7. SAVE ANNOTATED IMAGE
    # ======================================

    output_image = (
        OUTPUT_DIR / f"{image_path.stem}_detected.jpg"
    )

    annotated.save(
        output_image,
        format="JPEG",
        quality=95
    )

    # ======================================
    # 8. PREPARE JSON
    # ======================================

    result = {
        "image": image_path.name,
        "image_width": width,
        "image_height": height,
        "quantity": len(detections),
        "objects": objects,
        "detections": detections,
        "annotated_image": output_image.name
    }

    print(json.dumps(result, indent=2, ensure_ascii=False))

    return result


# ==========================================
# 9. PROCESS ALL IMAGES
# ==========================================

def process_all_images():

    if not IMAGE_DIR.exists():
        print(f"Image directory not found: {IMAGE_DIR}")
        return

    image_files = sorted(
        path for path in IMAGE_DIR.iterdir()
        if path.is_file()
        and path.suffix.lower() in IMAGE_EXTENSIONS
    )

    if not image_files:
        print("No images found!")
        return

    all_results = []

    for index, image_path in enumerate(image_files, start=1):
        print(f"\nImage {index}/{len(image_files)}")

        try:
            result = detect_objects(image_path)
            all_results.append(result)

        except Exception as error:
            print(f"Error processing {image_path.name}: {error}")

            all_results.append({
                "image": image_path.name,
                "error": str(error)
            })

    json_path = OUTPUT_DIR / "detection_results.json"

    with open(json_path, "w", encoding="utf-8") as file:
        json.dump(
            all_results,
            file,
            indent=2,
            ensure_ascii=False
        )

    print("\n====================================")
    print("PROCESSING COMPLETED")
    print("Images processed:", len(all_results))
    print("JSON results:", json_path)
    print("Annotated images:", OUTPUT_DIR)
    print("====================================")


# ==========================================
# 10. MAIN
# ==========================================

if __name__ == "__main__":
    process_all_images()
