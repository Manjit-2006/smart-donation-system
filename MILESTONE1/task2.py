# write code to print object name, quantity and
# confidence percentage from given images



import os
import json
import base64
import mimetypes
from pathlib import Path
from dotenv import load_dotenv
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage


# ------------------------------------------
# 1. Load Gemini API key
# ------------------------------------------
BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR.parent
ENV_FILE = PROJECT_DIR / ".env"

load_dotenv(ENV_FILE, override=True)


# ------------------------------------------
# 2. Initialize Gemini through LangChain
# ------------------------------------------
model = ChatGoogleGenerativeAI(
    model="gemini-flash-lite-latest",
    temperature=0.7
)


# ------------------------------------------
# 3. Analyze an image
# ------------------------------------------
def detect_objects(image_path):

    image_path = Path(image_path)

    if not image_path.is_file():
        raise FileNotFoundError(
            f"Image not found: {image_path}"
        )

    mime_type, _ = mimetypes.guess_type(
        str(image_path)
    )

    if not mime_type or not mime_type.startswith("image/"):
        raise ValueError("Unsupported image format")

    # Encode image as Base64
    with open(image_path, "rb") as file:
        encoded_image = base64.b64encode(
            file.read()
        ).decode("utf-8")

    # Prompt for donation item recognition
    prompt = """
You are an image analysis assistant for an AI-based
smart donation system.

Identify the visible objects in the supplied image.

Focus on donation items such as:
shirts, coats, sweaters, trousers, shoes, books,
food, toys, bags, and other recognizable items.

Instructions:
- Identify individual garments hanging on racks.
- Do not classify a garment as a person.
- Do not count a person as a donation item.
- Count distinguishable visible items.
- Avoid counting the same item more than once.
- Group objects by category.
- If an item is partly hidden, count it only if
  it can be reasonably distinguished.

Return ONLY valid JSON in this exact structure:

{
  "objects": [
    {
      "name": "shirt",
      "quantity": 2,
      "confidence_percentage": 85.0
    }
  ]
}

Quantity must be a non-negative integer.
Confidence must be between 0 and 100.
Confidence is an estimated visual confidence,
not a calibrated detector score.
Do not include Markdown or explanations.
If no objects can be identified, return:
{"objects": []}
"""

    # Send both text and image through LangChain
    message = HumanMessage(
        content=[
            {
                "type": "text",
                "text": prompt
            },
            {
                "type": "image_url",
                "image_url": (
                    f"data:{mime_type};base64,{encoded_image}"
                )
            }
        ]
    )

    response = model.invoke([message])

    # Extract response text
    content = response.content

    if isinstance(content, list):
        content = "".join(
            part.get("text", "")
            for part in content
            if isinstance(part, dict)
        )

    content = content.strip()

    # Remove Markdown code fences if present
    if content.startswith("```"):
        content = content.split("\n", 1)[1]
        content = content.rsplit("```", 1)[0].strip()

    # Convert JSON text to Python dictionary
    data = json.loads(content)

    objects = data.get("objects", [])

    # Validate the returned data
    for obj in objects:
        if not isinstance(obj.get("name"), str):
            raise ValueError("Invalid object name")

        quantity = obj.get("quantity")
        confidence = obj.get("confidence_percentage")

        if (
            isinstance(quantity, bool)
            or not isinstance(quantity, int)
            or quantity < 0
        ):
            raise ValueError("Invalid object quantity")

        if (
            isinstance(confidence, bool)
            or not isinstance(confidence, (int, float))
            or not 0 <= confidence <= 100
        ):
            raise ValueError("Invalid confidence percentage")

    return {
        "success": True,
        "image": image_path.name,
        "objects": objects
    }


# ------------------------------------------
# 4. Find and process all images
# ------------------------------------------
def main():

    images_dir = PROJECT_DIR / "images"

    extensions = {
        ".jpg", ".jpeg", ".png",
        ".bmp", ".webp", ".tif", ".tiff"
    }

    if not images_dir.is_dir():
        print(f"Images folder not found: {images_dir}")
        return

    image_files = sorted(
        file
        for file in images_dir.rglob("*")
        if (
            file.is_file()
            and file.suffix.lower() in extensions
            and not file.stem.lower().endswith("_detected")
        )
    )

    print(f"Images found: {len(image_files)}")

    all_results = []

    for index, image_path in enumerate(image_files, start=1):

        print(
            f"\nProcessing image {index}/{len(image_files)}: "
            f"{image_path.name}"
        )

        try:
            result = detect_objects(image_path)
            all_results.append(result)

            print(f"Image: {result['image']}")

            for obj in result["objects"]:
                print(f"Object name: {obj['name']}")
                print(f"Quantity: {obj['quantity']}")
                print(
                    "Confidence: "
                    f"{obj['confidence_percentage']}%"
                )
                print("-" * 30)

            if not result["objects"]:
                print("No identifiable objects returned.")

        except Exception as error:
            failed_result = {
                "success": False,
                "image": image_path.name,
                "error": str(error)
            }

            all_results.append(failed_result)
            print(f"Error: {error}")

    # ------------------------------------------
    # 5. Save combined JSON results
    # ------------------------------------------
    output_file = images_dir / "langchain_results.json"

    with open(output_file, "w", encoding="utf-8") as file:
        json.dump(all_results, file, indent=4)

    print("\n========== SUMMARY ==========")
    print(f"Total images: {len(image_files)}")
    print(
        "Successful images: "
        f"{sum(r['success'] for r in all_results)}"
    )
    print(f"Results saved to: {output_file}")


# ------------------------------------------
# 6. Run the program
# ------------------------------------------
if __name__ == "__main__":
    main()
