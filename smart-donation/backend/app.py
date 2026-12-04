from flask import Flask, request, session, jsonify
from flask_cors import CORS
import sqlite3
import os
import base64
import io
import re
import threading
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime
import random


app = Flask(__name__)

app.secret_key = "donate_vision_secret_key_2026"

app.config.update(
    SESSION_COOKIE_SAMESITE="None",
    SESSION_COOKIE_SECURE=True
)

CORS(
    app,
    supports_credentials=True,
    origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://smart-donation-system.onrender.com"
    ]
)

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "db", "database.db")


# ─── Database helpers ─────────────────────────────────────────────────────────

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def record_fulfillment_event(conn, fulfillment_id, status, action, actor_id, actor_role, details=""):
    conn.execute("""
        INSERT INTO fulfillment_events (
            fulfillment_id, status, action, actor_id, actor_role, details
        ) VALUES (?, ?, ?, ?, ?, ?)
    """, (fulfillment_id, status, action, actor_id, actor_role, details))


def init_db():
    conn = get_db()
    c = conn.cursor()

    # Donors
    c.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            name          TEXT NOT NULL,
            email         TEXT NOT NULL UNIQUE,
            password      TEXT NOT NULL,
            role          TEXT NOT NULL DEFAULT 'user',
            status        TEXT NOT NULL DEFAULT 'pending',
            denial_reason TEXT,
            reward_points INTEGER NOT NULL DEFAULT 0
        )
    """)

    # NGOs
    c.execute("""
        CREATE TABLE IF NOT EXISTS ngos (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            name          TEXT NOT NULL,
            email         TEXT NOT NULL UNIQUE,
            password      TEXT NOT NULL,
            role          TEXT NOT NULL DEFAULT 'ngo',
            status        TEXT NOT NULL DEFAULT 'pending',
            denial_reason TEXT,
            reg_number    TEXT NOT NULL DEFAULT '',
            phone         TEXT NOT NULL DEFAULT '',
            website       TEXT NOT NULL DEFAULT '',
            description   TEXT NOT NULL DEFAULT '',
            address       TEXT NOT NULL DEFAULT '',
            city          TEXT NOT NULL DEFAULT '',
            state         TEXT NOT NULL DEFAULT '',
            pincode       TEXT NOT NULL DEFAULT ''
        )
    """)

    # Admins
    c.execute("""
        CREATE TABLE IF NOT EXISTS admins (
            id       INTEGER PRIMARY KEY AUTOINCREMENT,
            name     TEXT NOT NULL,
            email    TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            role     TEXT NOT NULL DEFAULT 'admin'
        )
    """)

    # Migration: add status/denial_reason to existing tables if missing
    for tbl in ("users", "ngos"):
        cols = [r[1] for r in c.execute(f"PRAGMA table_info({tbl})").fetchall()]
        if "status" not in cols:
            c.execute(f"ALTER TABLE {tbl} ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'")
        if "denial_reason" not in cols:
            c.execute(f"ALTER TABLE {tbl} ADD COLUMN denial_reason TEXT")
    user_cols = {r[1] for r in c.execute("PRAGMA table_info(users)").fetchall()}
    if "reward_points" not in user_cols:
        c.execute("ALTER TABLE users ADD COLUMN reward_points INTEGER NOT NULL DEFAULT 0")
    ngo_cols = {r[1] for r in c.execute("PRAGMA table_info(ngos)").fetchall()}
    for column in ("reg_number", "phone", "website", "description", "address", "city", "state", "pincode"):
        if column not in ngo_cols:
            c.execute(f"ALTER TABLE ngos ADD COLUMN {column} TEXT NOT NULL DEFAULT ''")

    # Seed demo admin
    c.execute("INSERT OR IGNORE INTO admins (name, email, password) VALUES (?,?,?)",
              ("Admin", "admin@demo.com", generate_password_hash("admin123")))


    # NGO Requests
    c.execute("""
        CREATE TABLE IF NOT EXISTS donation_requests (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            ngo_id        INTEGER NOT NULL,
            ngo_name      TEXT NOT NULL,
            item_name     TEXT NOT NULL,
            category      TEXT NOT NULL,
            quantity      INTEGER NOT NULL,
            urgency       TEXT NOT NULL DEFAULT 'Medium',
            needed_by     TEXT,
            location      TEXT NOT NULL,
            notes         TEXT,
            status        TEXT NOT NULL DEFAULT 'Active',
            created_at    TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Seed demo donor + NGO as pre-approved so existing accounts still work
    c.execute("INSERT OR IGNORE INTO users  (name, email, password, status) VALUES (?,?,?,?)",
              ("Demo User", "user@demo.com", generate_password_hash("user123"), "approved"))
    c.execute("INSERT OR IGNORE INTO ngos   (name, email, password, status) VALUES (?,?,?,?)",
              ("Demo NGO",  "ngo@demo.com",  generate_password_hash("ngo123"),  "approved"))


    # Donor Donations table
    c.execute("""
        CREATE TABLE IF NOT EXISTS donations (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id       INTEGER NOT NULL,
            donor_name    TEXT NOT NULL,
            item_name     TEXT NOT NULL,
            category      TEXT NOT NULL DEFAULT 'General',
            original_qty  INTEGER NOT NULL,
            matched_qty   INTEGER NOT NULL DEFAULT 0,
            available_qty INTEGER NOT NULL,
            unit          TEXT NOT NULL DEFAULT 'unit',
            status        TEXT NOT NULL DEFAULT 'Available',
            notes         TEXT,
            delivery_address TEXT NOT NULL DEFAULT '',
            created_at    TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
        )
    """)
    donation_cols = [r[1] for r in c.execute("PRAGMA table_info(donations)").fetchall()]
    if "delivery_address" not in donation_cols:
        c.execute("ALTER TABLE donations ADD COLUMN delivery_address TEXT NOT NULL DEFAULT ''")

    # Match Fulfillments / Pickups table
    c.execute("""
        CREATE TABLE IF NOT EXISTS match_fulfillments (
            id                    INTEGER PRIMARY KEY AUTOINCREMENT,
            donation_id           INTEGER,
            request_id            INTEGER,
            donor_id              INTEGER NOT NULL,
            donor_name            TEXT NOT NULL,
            ngo_id                INTEGER NOT NULL,
            ngo_name              TEXT NOT NULL,
            item_name             TEXT NOT NULL,
            category              TEXT NOT NULL,
            quantity              INTEGER NOT NULL,
            unit                  TEXT DEFAULT 'unit',
            match_score           INTEGER DEFAULT 95,
            status                TEXT NOT NULL DEFAULT 'Matched',
            pickup_date           TEXT,
            pickup_time           TEXT,
            pickup_address        TEXT,
            contact_phone         TEXT,
            notes                 TEXT,
            proof_image           TEXT,
            proof_notes           TEXT,
            receipt_confirmed_at  TEXT,
            created_at            TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at            TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Add city, state, receipt_no columns to match_fulfillments if not present
    mf_cols = [r[1] for r in c.execute("PRAGMA table_info(match_fulfillments)").fetchall()]
    for col, ctype in [("city", "TEXT"), ("state", "TEXT"), ("receipt_no", "TEXT")]:
        if col not in mf_cols:
            c.execute(f"ALTER TABLE match_fulfillments ADD COLUMN {col} {ctype}")
    for col, ctype in [
        ("pickup_confirmed_at", "TEXT"),
        ("quantity_received", "INTEGER"),
    ]:
        if col not in mf_cols:
            c.execute(f"ALTER TABLE match_fulfillments ADD COLUMN {col} {ctype}")

    c.execute("""
        CREATE TABLE IF NOT EXISTS fulfillment_events (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            fulfillment_id  INTEGER NOT NULL,
            status          TEXT NOT NULL,
            action          TEXT NOT NULL,
            actor_id        INTEGER NOT NULL,
            actor_role      TEXT NOT NULL,
            details         TEXT NOT NULL DEFAULT '',
            created_at      TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(fulfillment_id) REFERENCES match_fulfillments(id)
        )
    """)

    c.execute("""
        CREATE TABLE IF NOT EXISTS ngo_inventory (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            ngo_id      INTEGER NOT NULL,
            item_name   TEXT NOT NULL,
            category    TEXT NOT NULL DEFAULT 'General',
            quantity    INTEGER NOT NULL DEFAULT 0,
            unit        TEXT NOT NULL DEFAULT 'unit',
            updated_at  TEXT DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(ngo_id, item_name, category, unit),
            FOREIGN KEY(ngo_id) REFERENCES ngos(id)
        )
    """)

    # Notifications table
    c.execute("""
        CREATE TABLE IF NOT EXISTS notifications (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id     INTEGER NOT NULL,
            role        TEXT NOT NULL,
            title       TEXT NOT NULL,
            message     TEXT NOT NULL,
            type        TEXT DEFAULT 'info',
            is_read     INTEGER DEFAULT 0,
            link_tab    TEXT,
            created_at  TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Seed demo donation for Demo User if donations table is empty
    d_cnt = c.execute("SELECT COUNT(*) FROM donations").fetchone()[0]
    if d_cnt == 0:
        demo_user_row = c.execute("SELECT id, name FROM users WHERE email='user@demo.com'").fetchone()
        if demo_user_row:
            uid, uname = demo_user_row[0], demo_user_row[1]
            c.execute("""
                INSERT INTO donations (user_id, donor_name, item_name, category, original_qty, matched_qty, available_qty, unit, status, notes)
                VALUES (?, ?, 'Textbooks & Notebooks', 'Education', 10, 0, 10, 'Items', 'Available', 'High school study guides and reference books')
            """, (uid, uname))

    # Seed initial donation request for Demo NGO if empty
    cnt = c.execute("SELECT COUNT(*) FROM donation_requests").fetchone()[0]
    if cnt == 0:
        demo_ngo_row = c.execute("SELECT id, name FROM ngos WHERE email='ngo@demo.com'").fetchone()
        if demo_ngo_row:
            ngo_id, ngo_name = demo_ngo_row[0], demo_ngo_row[1]
            c.execute("""
                INSERT INTO donation_requests (ngo_id, ngo_name, item_name, category, quantity, urgency, needed_by, location, notes, status)
                VALUES (?, ?, 'Books & Learning Material', 'Education', 4, 'Medium', '2026-11-15', 'Bangalore, Karnataka', 'Educational reading material', 'Active')
            """, (ngo_id, ngo_name))

    conn.commit()
    conn.close()

# ─── Helpers ──────────────────────────────────────────────────────────────────

def err(msg, code=400):
    return jsonify({"error": msg}), code


def ok(msg, **extras):
    return jsonify({"message": msg, **extras}), 200


def require_admin():
    """Return None if admin, or an error response tuple."""
    if session.get("user_role") != "admin":
        return err("Admin access required.", 403)
    return None


# ─── Florence-2 image detection ───────────────────────────────────────────────

FLORENCE_MODEL = "microsoft/Florence-2-base-ft"
FLORENCE_TASK = "<OD>"
_florence_model = None
_florence_lock = threading.Lock()

CATALOG_RULES = (
    (("notebook", "stationery", "backpack", "school bag", "pencil", "pen", "eraser", "ruler"),
     "Notebooks & Stationery (Education)"),
    (("book", "textbook", "novel", "magazine"),
     "Book (Education)"),
    (("dress", "shirt", "clothing", "clothes", "jacket", "sweater", "hoodie",
      "trouser", "jeans", "skirt", "coat", "saree", "uniform", "shoe", "sandal", "sock"),
     "Dress (Clothing)"),
    (("blanket", "pillow", "bedding", "quilt", "mattress", "sheet", "towel", "tent"),
     "Blanket (Living & Relief)"),
    (("phone", "mobile", "smartphone", "laptop", "computer", "tablet",
      "keyboard", "monitor", "headphone", "charger", "camera"),
     "Mobile Phone (Technology)"),
    (("rice", "food", "grain", "dal", "wheat", "flour", "milk",
      "cereal", "oil", "biscuit", "snack", "vegetable", "fruit",
      "bread", "egg", "bean", "pulse", "noodle"),
     "Rice Staples (Food & Nutrition)"),
    (("medicine", "first aid"),
     "First-Aid & Medical Supplies (Healthcare)"),
    (("chair", "table"),
     "Furniture (Furniture)"),
    (("toy", "ball"),
     "Sports & Recreation (Sports & Recreation)"),
)


def _pretty_label(label):
    cleaned = " ".join(str(label).replace("_", " ").split())
    return cleaned[:1].upper() + cleaned[1:] if cleaned else "Item"


def _catalog_for(label):
    words = re.findall(r"[a-z0-9]+", str(label).lower())
    words = [word[:-1] if len(word) > 3 and word.endswith("s") and not word.endswith("ss") else word for word in words]
    for keywords, catalog in CATALOG_RULES:
        for keyword in keywords:
            keyword_words = re.findall(r"[a-z0-9]+", keyword.lower())
            keyword_words = [
                word[:-1] if len(word) > 3 and word.endswith("s") and not word.endswith("ss") else word
                for word in keyword_words
            ]
            phrase_length = len(keyword_words)
            if any(
                words[index:index + phrase_length] == keyword_words
                for index in range(len(words) - phrase_length + 1)
            ):
                return catalog, catalog.split("(")[-1].rstrip(")")
    return "", "General"


def _load_florence():
    global _florence_model
    if _florence_model is not None:
        return _florence_model

    with _florence_lock:
        if _florence_model is not None:
            return _florence_model
        try:
            import torch
            from transformers import AutoModelForCausalLM, AutoProcessor
            processor = AutoProcessor.from_pretrained(FLORENCE_MODEL, trust_remote_code=True)
            model = AutoModelForCausalLM.from_pretrained(
                FLORENCE_MODEL,
                trust_remote_code=True,
                torch_dtype=torch.float32,
            )
            model.to("cpu")
            model.eval()
        except Exception as error:
            app.logger.exception("Could not load the Florence-2 model")
            raise RuntimeError(
                "Florence-2 could not be loaded. Install the backend requirements "
                "and ensure the server can download the model from Hugging Face."
            ) from error
        _florence_model = (torch, processor, model)
        return _florence_model


def _box_iou(box_a, box_b):
    left = max(box_a[0], box_b[0])
    top = max(box_a[1], box_b[1])
    right = min(box_a[2], box_b[2])
    bottom = min(box_a[3], box_b[3])
    intersection = max(0, right - left) * max(0, bottom - top)
    area_a = max(0, box_a[2] - box_a[0]) * max(0, box_a[3] - box_a[1])
    area_b = max(0, box_b[2] - box_b[0]) * max(0, box_b[3] - box_b[1])
    union = area_a + area_b - intersection
    return intersection / union if union else 0


def _run_florence(image):
    torch, processor, model = _load_florence()
    image = image.copy()
    image.thumbnail((1024, 1024))

    try:
        inputs = processor(text=FLORENCE_TASK, images=image, return_tensors="pt")
        with torch.no_grad():
            generated_ids = model.generate(
                input_ids=inputs["input_ids"],
                pixel_values=inputs["pixel_values"],
                max_new_tokens=1024,
                num_beams=3,
                do_sample=False,
            )
        generated_text = processor.batch_decode(generated_ids, skip_special_tokens=False)[0]
        parsed = processor.post_process_generation(
            generated_text,
            task=FLORENCE_TASK,
            image_size=(image.width, image.height),
        )
    except Exception as error:
        app.logger.exception("Florence-2 inference failed")
        raise RuntimeError("Florence-2 could not analyze this image. Please try again.") from error

    detections = parsed.get(FLORENCE_TASK, {})
    labels = detections.get("labels", [])
    boxes = detections.get("bboxes", [])
    kept = []
    for label, box in zip(labels, boxes):
        normalized = " ".join(str(label).strip(" .").split())
        if not normalized or normalized.lower() in {"unknown", "unknown object"}:
            continue
        normalized = normalized.lower()
        catalog_item, _ = _catalog_for(normalized)
        if not catalog_item:
            continue
        try:
            coordinates = [float(value) for value in box]
        except (TypeError, ValueError):
            continue
        if len(coordinates) != 4:
            continue
        if any(
            prior_label == normalized and _box_iou(coordinates, prior_box) > 0.65
            for prior_label, _, prior_box in kept
        ):
            continue
        kept.append((normalized, 1, coordinates))

    counts = {}
    for label, _, _ in kept:
        counts[label] = counts.get(label, 0) + 1

    items = []
    for label, quantity in counts.items():
        name = _pretty_label(label)
        catalog_item, category = _catalog_for(name)
        items.append({
            "name": name,
            "label": name,
            "quantity": quantity,
            "category": category,
            "catalogItem": catalog_item,
            "unit": "pieces",
        })
    return items


@app.route("/api/detect-items", methods=["POST"])
def detect_items():
    if "user_id" not in session:
        return err("Authentication required.", 401)

    data = request.get_json(force=True, silent=True) or {}
    image_data = str(data.get("image") or "").strip()
    if not image_data:
        return err("An image is required.")

    if image_data.startswith("data:") and "," in image_data:
        image_data = image_data.split(",", 1)[1]

    if len(image_data) > 12 * 1024 * 1024:
        return err("Image is too large. Please use an image under 8 MB.")

    try:
        raw = base64.b64decode(image_data)
        from PIL import Image, ImageOps
        image = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
    except Exception:
        app.logger.exception("Could not decode uploaded image")
        return err("Unsupported or corrupted image file.")

    try:
        items = _run_florence(image)
    except RuntimeError as error:
        return err(str(error), 503)
    except Exception:
        app.logger.exception("Florence-2 image detection failed")
        return err("Florence-2 image analysis failed unexpectedly. Please try again.", 502)

    if not items:
        return jsonify({
            "detected": False,
            "items": [],
            "message": "Item is not detected. Please upload an image with a clear, valid donation item and try again.",
        }), 200

    return jsonify({
        "detected": True,
        "items": items,
        "count": sum(item["quantity"] for item in items),
        "message": f"Florence-2 detected {len(items)} donation item type(s).",
    }), 200


# ─── Donor endpoints ──────────────────────────────────────────────────────────

@app.route("/api/donor/signup", methods=["POST"])
def donor_signup():
    d = request.get_json(force=True)
    name     = (d.get("firstName","") + " " + d.get("lastName","")).strip()
    email    = (d.get("email","")).strip().lower()
    password = d.get("password","")
    confirm  = d.get("confirmPassword","")

    if not name or not email or not password:
        return err("Name, email and password are required.")
    if password != confirm:
        return err("Passwords do not match.")
    if len(password) < 8:
        return err("Password must be at least 8 characters.")

    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO users (name, email, password, status) VALUES (?, ?, ?, 'pending')",
            (name, email, generate_password_hash(password))
        )
        conn.commit()
    except sqlite3.IntegrityError:
        conn.close()
        return err("An account with that email already exists.", 409)
    conn.close()
    return ok("Account created! Your registration is pending admin approval.")


@app.route("/api/donor/login", methods=["POST"])
def donor_login():
    d     = request.get_json(force=True)
    email = (d.get("email","")).strip().lower()
    pw    = d.get("password","")

    conn = get_db()
    row  = conn.execute("SELECT * FROM users WHERE LOWER(email)=?", (email,)).fetchone()
    conn.close()

    if not row or not check_password_hash(row["password"], pw):
        return err("Invalid email or password.", 401)

    status = row["status"]
    if status == "pending":
        return err("Your account is awaiting admin approval. Please check back soon.", 403)
    if status == "denied":
        reason = row["denial_reason"] or "No reason provided."
        return err(f"Your account has been denied. Reason: {reason}", 403)

    session.clear()
    session["user_id"]   = row["id"]
    session["user_name"] = row["name"]
    session["user_email"] = row["email"]
    session["user_role"] = "user"

    return ok("Login successful.", user={"name": row["name"], "email": row["email"], "role": "user"})


# ─── Donor Donation Management endpoints ─────────────────────────────────────

@app.route("/api/donor/donations", methods=["GET"])
def donor_get_donations():
    if "user_id" not in session or session.get("user_role") != "user":
        return err("Donor authentication required.", 401)

    user_id = session["user_id"]
    conn = get_db()
    rows = conn.execute("SELECT * FROM donations WHERE user_id = ? ORDER BY id DESC", (user_id,)).fetchall()
    conn.close()

    return jsonify({"donations": [dict(r) for r in rows]}), 200


@app.route("/api/donor/donations", methods=["POST"])
def donor_create_donation():
    if "user_id" not in session or session.get("user_role") != "user":
        return err("Donor authentication required.", 401)

    d = request.get_json(force=True)
    item_name = d.get("itemName", "").strip()
    category = d.get("category", "General").strip()
    quantity = d.get("quantity", 1)
    unit = d.get("unit", "unit").strip()
    notes = d.get("notes", "").strip()
    delivery_address = str(d.get("deliveryAddress", "")).strip()

    if not item_name:
        return err("Item name is required.")
    if not delivery_address:
        return err("Delivery address is required.")
    try:
        qty = int(quantity)
        if qty <= 0:
            return err("Quantity must be greater than 0.")
    except (ValueError, TypeError):
        return err("Valid quantity number required.")

    user_id = session["user_id"]
    donor_name = session.get("user_name", "Donor")

    conn = get_db()
    cur = conn.cursor()
    cur.execute("""
        INSERT INTO donations (user_id, donor_name, item_name, category, original_qty, matched_qty, available_qty, unit, status, notes, delivery_address)
        VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'Available', ?, ?)
    """, (user_id, donor_name, item_name, category, qty, qty, unit, notes, delivery_address))
    conn.commit()
    new_id = cur.lastrowid
    conn.close()

    return ok("Donation recorded successfully!", donation_id=new_id)


@app.route("/api/donor/donations/<int:donation_id>", methods=["PUT"])
def donor_update_donation(donation_id):
    if "user_id" not in session or session.get("user_role") != "user":
        return err("Donor authentication required.", 401)

    d = request.get_json(force=True)
    user_id = session["user_id"]

    conn = get_db()
    row = conn.execute("SELECT * FROM donations WHERE id = ? AND user_id = ?", (donation_id, user_id)).fetchone()
    if not row:
        conn.close()
        return err("Donation record not found.", 404)

    qty = d.get("availableQty", row["available_qty"])
    status = d.get("status", row["status"])

    conn.execute("UPDATE donations SET available_qty = ?, status = ? WHERE id = ?", (qty, status, donation_id))
    conn.commit()
    conn.close()
    return ok("Donation updated successfully.")


@app.route("/api/donor/donations/<int:donation_id>", methods=["DELETE"])
def donor_delete_donation(donation_id):
    if "user_id" not in session or session.get("user_role") != "user":
        return err("Donor authentication required.", 401)

    user_id = session["user_id"]
    conn = get_db()
    conn.execute("DELETE FROM donations WHERE id = ? AND user_id = ?", (donation_id, user_id))
    conn.commit()
    conn.close()
    return ok("Donation deleted successfully.")


@app.route("/api/donor/donations/with-ngo-matches", methods=["GET"])
def donor_donations_with_ngo_matches():
    """Returns all donor donations enriched with matching NGO requests for the same item/category."""
    if "user_id" not in session or session.get("user_role") != "user":
        return err("Donor authentication required.", 401)

    user_id = session["user_id"]
    conn = get_db()

    donations = conn.execute(
        "SELECT * FROM donations WHERE user_id = ? ORDER BY id DESC", (user_id,)
    ).fetchall()

    active_requests = conn.execute(
        "SELECT r.*, n.name as ngo_name, n.email as ngo_email FROM donation_requests r "
        "JOIN ngos n ON r.ngo_id = n.id WHERE r.status = 'Active' AND r.quantity > 0"
    ).fetchall()

    result = []
    for don in donations:
        d = dict(don)
        reserved_donation = conn.execute("""
            SELECT COALESCE(SUM(quantity), 0)
            FROM match_fulfillments
            WHERE donation_id = ? AND status IN ('Matched', 'Pickup Scheduled', 'Received', 'Proof Uploaded')
        """, (d["id"],)).fetchone()[0]
        d["available_qty"] = max(0, d["available_qty"] - reserved_donation)
        matched_ngos = []
        for req in active_requests:
            r = dict(req)
            reserved_request = conn.execute("""
                SELECT COALESCE(SUM(quantity), 0)
                FROM match_fulfillments
                WHERE request_id = ? AND status IN ('Matched', 'Pickup Scheduled', 'Received', 'Proof Uploaded')
            """, (r["id"],)).fetchone()[0]
            r["quantity"] = max(0, r["quantity"] - reserved_request)
            score = calculate_match_score(d, r)
            if score >= 55 and r["quantity"] > 0 and d["available_qty"] > 0:
                matched_ngos.append({
                    "request_id": r["id"],
                    "ngo_id": r["ngo_id"],
                    "ngo_name": r["ngo_name"],
                    "ngo_email": r.get("ngo_email", ""),
                    "item_name": r["item_name"],
                    "category": r["category"],
                    "quantity_needed": r["quantity"],
                    "urgency": r.get("urgency", "Medium"),
                    "location": r.get("location", "Bangalore, Karnataka"),
                    "needed_by": r.get("needed_by", ""),
                    "match_score": score,
                })
        matched_ngos.sort(key=lambda x: x["match_score"], reverse=True)
        d["matched_ngos"] = matched_ngos
        result.append(d)

    conn.close()
    return jsonify({"donations": result}), 200


@app.route("/api/ngos/verified", methods=["GET"])
def get_verified_ngos():
    """Returns all approved NGOs with their active requests for donors to find and fulfill."""
    conn = get_db()
    ngos = conn.execute("SELECT id, name, email FROM ngos WHERE status='approved'").fetchall()
    result = []

    for ngo in ngos:
        requests = conn.execute(
            "SELECT * FROM donation_requests WHERE ngo_id = ? AND status='Active' ORDER BY id DESC",
            (ngo["id"],)
        ).fetchall()
        result.append({
            "id": ngo["id"],
            "name": ngo["name"],
            "email": ngo["email"],
            "location": requests[0]["location"] if requests else "Bangalore, Karnataka",
            "description": "Verified partner organization dedicated to community support and sustainable aid.",
            "isApproved": True,
            "requests": [dict(r) for r in requests]
        })
    conn.close()
    return jsonify({"ngos": result}), 200


@app.route("/api/donor/requests", methods=["GET"])
def donor_get_requests():
    """Returns all active NGO donation requests for donors to browse and donate."""
    conn = get_db()
    rows = conn.execute("""
        SELECT r.*, n.name as ngo_name, n.email as ngo_email
        FROM donation_requests r
        JOIN ngos n ON r.ngo_id = n.id
        WHERE r.status = 'Active' AND r.quantity > 0
        ORDER BY r.id DESC
    """).fetchall()

    result = []
    for r in rows:
        r_dict = dict(r)
        reserved = conn.execute("""
            SELECT COALESCE(SUM(quantity), 0)
            FROM match_fulfillments
            WHERE request_id = ? AND status IN ('Matched', 'Pickup Scheduled', 'Received', 'Proof Uploaded')
        """, (r_dict["id"],)).fetchone()[0]
        r_dict["quantity"] = max(0, r_dict["quantity"] - reserved)
        fulfilled = conn.execute(
            "SELECT COALESCE(SUM(COALESCE(quantity_received, quantity)), 0) FROM match_fulfillments WHERE request_id = ? AND status = 'Completed'",
            (r_dict["id"],)
        ).fetchone()[0]
        r_dict["fulfilled_quantity"] = fulfilled
        result.append(r_dict)
    conn.close()

    return jsonify({"requests": result}), 200


@app.route("/api/donor/fulfill", methods=["POST"])
def donor_fulfill_request():
    """Create a donor-confirmed match; pickup scheduling is a separate donor action."""
    if "user_id" not in session or session.get("user_role") != "user":
        return err("Donor authentication required.", 401)

    d = request.get_json(force=True)
    request_id = d.get("requestId")
    try:
        quantity = int(d.get("quantity", 1))
    except (TypeError, ValueError):
        return err("Quantity must be a valid number.")
    if not request_id or quantity <= 0:
        return err("Valid request ID and quantity are required.")

    conn = get_db()
    req = conn.execute(
        "SELECT * FROM donation_requests WHERE id = ? AND status = 'Active'",
        (request_id,)
    ).fetchone()
    if req is None or req["quantity"] <= 0:
        conn.close()
        return err("Active NGO request not found.", 404)

    reserved = conn.execute("""
        SELECT COALESCE(SUM(quantity), 0)
        FROM match_fulfillments
        WHERE request_id = ? AND status IN ('Matched', 'Pickup Scheduled', 'Received', 'Proof Uploaded')
    """, (request_id,)).fetchone()[0]
    if quantity > req["quantity"] - reserved:
        conn.close()
        return err("Donation quantity exceeds the NGO request's remaining unreserved quantity.")

    user_id = session["user_id"]
    donor_name = session.get("user_name", "Donor")

    cur = conn.cursor()
    cur.execute("""
        INSERT INTO donations (user_id, donor_name, item_name, category, original_qty, matched_qty, available_qty, unit, status, notes)
        VALUES (?, ?, ?, ?, ?, 0, ?, 'unit', 'Available', ?)
    """, (user_id, donor_name, req["item_name"], req["category"], quantity, quantity, f"Donation pledged to {req['ngo_name']}"))
    don_id = cur.lastrowid

    cur.execute("""
        INSERT INTO match_fulfillments (
            donation_id, request_id, donor_id, donor_name, ngo_id, ngo_name,
            item_name, category, quantity, unit, match_score, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'unit', 100, 'Matched', ?)
    """, (
        don_id, req["id"], user_id, donor_name, req["ngo_id"], req["ngo_name"],
        req["item_name"], req["category"], quantity, f"Donation confirmed by {donor_name}"
    ))
    f_id = cur.lastrowid
    record_fulfillment_event(
        conn, f_id, "Matched", "donation_confirmed", user_id, "user",
        f"Donor confirmed {quantity} units for {req['ngo_name']}."
    )
    conn.commit()
    conn.close()

    add_notification(
        user_id, "user",
        "Donation Matched",
        f"Your donation of {quantity} {req['item_name']} is matched with {req['ngo_name']}. Schedule pickup to continue.",
        notif_type="match", link_tab="pickups"
    )
    add_notification(
        req["ngo_id"], "ngo",
        "New Donation Match",
        f"{donor_name} confirmed {quantity} {req['item_name']} for your request. Awaiting pickup details.",
        notif_type="match", link_tab="matched"
    )

    return ok("Donation confirmed with the NGO. Schedule pickup to continue.", fulfillment_id=f_id)



def add_notification(user_id, role, title, message, notif_type='info', link_tab=''):
    try:
        conn = get_db()
        conn.execute("""
            INSERT INTO notifications (user_id, role, title, message, type, is_read, link_tab)
            VALUES (?, ?, ?, ?, ?, 0, ?)
        """, (user_id, role, title, message, notif_type, link_tab))
        conn.commit()
        conn.close()
    except Exception as e:
        print("Notification insert error:", e)


# ─── Notifications Endpoints ──────────────────────────────────────────────────

@app.route("/api/notifications", methods=["GET"])
def get_notifications():
    if "user_id" not in session:
        return err("Authentication required.", 401)
    
    uid = session["user_id"]
    role = session.get("user_role", "user")

    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM notifications WHERE user_id = ? AND role = ? ORDER BY id DESC LIMIT 30",
        (uid, role)
    ).fetchall()
    unread_count = conn.execute(
        "SELECT COUNT(*) FROM notifications WHERE user_id = ? AND role = ? AND is_read = 0",
        (uid, role)
    ).fetchone()[0]
    conn.close()

    return jsonify({
        "notifications": [dict(r) for r in rows],
        "unread_count": unread_count
    }), 200


@app.route("/api/notifications/read", methods=["POST"])
def mark_notifications_read():
    if "user_id" not in session:
        return err("Authentication required.", 401)

    uid = session["user_id"]
    role = session.get("user_role", "user")

    conn = get_db()
    conn.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND role = ?", (uid, role))
    conn.commit()
    conn.close()

    return ok("Notifications marked as read.")


# ─── Matching Engine ──────────────────────────────────────────────────────────

def get_item_name_keywords(value):
    words = re.findall(r"[a-z0-9]+", (value or "").strip().lower())
    return {
        word[:-3] + "y" if len(word) > 4 and word.endswith("ies")
        else word[:-1] if len(word) > 3 and word.endswith("s") and not word.endswith("ss")
        else word
        for word in words
    }


def calculate_match_score(don, req):
    score = 50
    # Category match
    cat_d = (don.get("category") or "").strip().lower()
    cat_r = (req.get("category") or "").strip().lower()
    if cat_d and cat_r:
        if cat_d == cat_r or cat_d in cat_r or cat_r in cat_d:
            score += 35
        elif any(k in cat_d and k in cat_r for k in ["book", "edu", "cloth", "food", "health", "tech"]):
            score += 30

    # Item name keyword overlap
    item_d = (don.get("item_name") or "").strip().lower()
    item_r = (req.get("item_name") or "").strip().lower()
    words_d = get_item_name_keywords(item_d)
    words_r = get_item_name_keywords(item_r)
    overlap = words_d.intersection(words_r)
    if not overlap:
        return 0
    score += min(15, len(overlap) * 8)

    # Urgency boost
    urgency = (req.get("urgency") or "").lower()
    if urgency in ["high", "critical"]:
        score += 5

    return min(99, score)


@app.route("/api/matching/detected-preview", methods=["POST"])
def preview_detected_matches():
    if "user_id" not in session or session.get("user_role") != "user":
        return err("Donor authentication required.", 401)

    data = request.get_json(force=True, silent=True) or {}
    items = data.get("items")
    if not isinstance(items, list) or not items or len(items) > 20:
        return err("Provide between 1 and 20 detected items.")

    normalized_items = []
    for item in items:
        if not isinstance(item, dict):
            return err("Each detected item must be an object.")
        item_name = str(item.get("item_name") or "").strip()
        category = str(item.get("category") or "General").strip()
        unit = str(item.get("unit") or "pieces").strip()
        try:
            quantity = int(item.get("quantity", 1))
        except (TypeError, ValueError):
            return err("Detected item quantities must be valid numbers.")
        if not item_name or quantity <= 0:
            return err("Each detected item needs a name and a positive quantity.")
        normalized_items.append({
            "item_name": item_name,
            "category": category,
            "unit": unit,
            "quantity": quantity,
        })

    conn = get_db()
    requests = conn.execute("""
        SELECT r.*, n.email AS ngo_email
        FROM donation_requests r
        JOIN ngos n ON n.id = r.ngo_id
        WHERE r.status = 'Active' AND r.quantity > 0
    """).fetchall()
    reserved_rows = conn.execute("""
        SELECT request_id, COALESCE(SUM(quantity), 0) AS reserved
        FROM match_fulfillments
        WHERE status IN ('Matched', 'Pickup Scheduled', 'Received', 'Proof Uploaded')
        GROUP BY request_id
    """).fetchall()
    reserved_by_request = {row["request_id"]: row["reserved"] for row in reserved_rows}

    matches_by_item = []
    for index, item in enumerate(normalized_items):
        donation = {
            "item_name": item["item_name"],
            "category": item["category"],
            "available_qty": item["quantity"],
        }
        matches = []
        for request_row in requests:
            req = dict(request_row)
            remaining = max(0, req["quantity"] - reserved_by_request.get(req["id"], 0))
            score = calculate_match_score(donation, req)
            if score >= 55 and remaining > 0:
                matches.append({
                    "request_id": req["id"],
                    "ngo_id": req["ngo_id"],
                    "ngo_name": req["ngo_name"],
                    "ngo_email": req.get("ngo_email", ""),
                    "item_name": req["item_name"],
                    "category": req["category"],
                    "quantity_needed": remaining,
                    "suggested_quantity": min(item["quantity"], remaining),
                    "unit": item["unit"],
                    "urgency": req.get("urgency", "Medium"),
                    "location": req.get("location", ""),
                    "match_score": score,
                })
        matches.sort(key=lambda match: match["match_score"], reverse=True)
        matches_by_item.append({"index": index, "matches": matches})

    conn.close()
    return jsonify({"items": matches_by_item}), 200


@app.route("/api/matching/detected-select", methods=["POST"])
def select_detected_match():
    if "user_id" not in session or session.get("user_role") != "user":
        return err("Donor authentication required.", 401)

    data = request.get_json(force=True, silent=True) or {}
    item_name = str(data.get("item_name") or "").strip()
    category = str(data.get("category") or "General").strip()
    unit = str(data.get("unit") or "pieces").strip()
    try:
        request_id = int(data.get("request_id"))
    except (TypeError, ValueError):
        return err("A valid NGO request ID is required.")
    try:
        quantity = int(data.get("quantity", 1))
    except (TypeError, ValueError):
        return err("Detected item quantity must be a valid number.")
    if not item_name or not request_id or quantity <= 0:
        return err("A detected item, valid NGO request, and positive quantity are required.")

    conn = get_db()
    conn.execute("BEGIN IMMEDIATE")
    req = conn.execute(
        "SELECT * FROM donation_requests WHERE id = ? AND status = 'Active'",
        (request_id,)
    ).fetchone()
    if not req:
        conn.close()
        return err("The selected NGO request is no longer active.", 409)

    score = calculate_match_score(
        {"item_name": item_name, "category": category},
        dict(req)
    )
    if score < 55:
        conn.close()
        return err("This detected item does not match the selected NGO request.", 409)

    reserved = conn.execute("""
        SELECT COALESCE(SUM(quantity), 0)
        FROM match_fulfillments
        WHERE request_id = ? AND status IN ('Matched', 'Pickup Scheduled', 'Received', 'Proof Uploaded')
    """, (request_id,)).fetchone()[0]
    if quantity > req["quantity"] - reserved:
        conn.close()
        return err("The selected NGO request no longer has enough unreserved quantity.", 409)

    donor_id = session["user_id"]
    donor_name = session.get("user_name", "Donor")
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO donations (
            user_id, donor_name, item_name, category, original_qty, matched_qty,
            available_qty, unit, status, notes, delivery_address
        ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'Available', ?, '')
    """, (
        donor_id, donor_name, item_name, category, quantity, quantity, unit,
        f"Detected from uploaded image and matched with {req['ngo_name']}."
    ))
    donation_id = cursor.lastrowid

    cursor.execute("""
        INSERT INTO match_fulfillments (
            donation_id, request_id, donor_id, donor_name, ngo_id, ngo_name,
            item_name, category, quantity, unit, match_score, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Matched', ?)
    """, (
        donation_id, req["id"], donor_id, donor_name, req["ngo_id"], req["ngo_name"],
        item_name, category, quantity, unit, score,
        f"Image-detected donation confirmed by {donor_name}."
    ))
    fulfillment_id = cursor.lastrowid
    record_fulfillment_event(
        conn, fulfillment_id, "Matched", "donation_confirmed", donor_id, "user",
        f"Donor confirmed {quantity} {unit} of {item_name} for {req['ngo_name']}."
    )
    conn.commit()
    conn.close()

    add_notification(
        donor_id, "user",
        "Image-Detected Donation Matched",
        f"You selected {req['ngo_name']} for {quantity} {item_name}. Schedule a pickup to continue.",
        notif_type="match", link_tab="pickups"
    )
    add_notification(
        req["ngo_id"], "ngo",
        "New Image-Detected Match",
        f"{donor_name} selected your request for {quantity} {item_name}. Pickup details are pending.",
        notif_type="match", link_tab="matched"
    )
    return ok(
        "Detected donation matched. Schedule a pickup to continue.",
        donation_id=donation_id,
        fulfillment_id=fulfillment_id,
        match_score=score,
        ngo_name=req["ngo_name"],
        item_name=item_name,
        quantity=quantity,
        unit=unit,
        location=req["location"],
    )


@app.route("/api/matching/run", methods=["POST"])
def run_matches():
    if "user_id" not in session:
        return err("Authentication required.", 401)

    conn = get_db()
    # Fetch all active requests with quantity > 0
    requests = conn.execute("SELECT * FROM donation_requests WHERE status='Active' AND quantity > 0").fetchall()
    
    # Fetch donations
    uid = session["user_id"]
    role = session.get("user_role")
    if role == "user":
        donations = conn.execute("SELECT * FROM donations WHERE user_id = ? AND available_qty > 0", (uid,)).fetchall()
    else:
        donations = conn.execute("SELECT * FROM donations WHERE available_qty > 0").fetchall()

    matches = []
    for d in donations:
        d_dict = dict(d)
        reserved_donation = conn.execute("""
            SELECT COALESCE(SUM(quantity), 0)
            FROM match_fulfillments
            WHERE donation_id = ? AND status IN ('Matched', 'Pickup Scheduled', 'Received', 'Proof Uploaded')
        """, (d_dict["id"],)).fetchone()[0]
        d_dict["available_qty"] = max(0, d_dict["available_qty"] - reserved_donation)
        for r in requests:
            r_dict = dict(r)
            reserved = conn.execute("""
                SELECT COALESCE(SUM(quantity), 0)
                FROM match_fulfillments
                WHERE request_id = ? AND status IN ('Matched', 'Pickup Scheduled', 'Received', 'Proof Uploaded')
            """, (r_dict["id"],)).fetchone()[0]
            r_dict["quantity"] = max(0, r_dict["quantity"] - reserved)
            score = calculate_match_score(d_dict, r_dict)
            if score >= 55 and r_dict["quantity"] > 0 and d_dict["available_qty"] > 0:
                # Check suggested quantity
                suggested_qty = min(d_dict["available_qty"], r_dict["quantity"])
                matches.append({
                    "id": f"{d_dict['id']}_{r_dict['id']}",
                    "donation_id": d_dict["id"],
                    "request_id": r_dict["id"],
                    "donor_id": d_dict["user_id"],
                    "donor_name": d_dict["donor_name"],
                    "ngo_id": r_dict["ngo_id"],
                    "ngo_name": r_dict["ngo_name"],
                    "item_name": d_dict["item_name"],
                    "requested_item": r_dict["item_name"],
                    "category": d_dict["category"],
                    "suggested_quantity": suggested_qty,
                    "unit": d_dict.get("unit", "Items"),
                    "match_score": score,
                    "location": r_dict.get("location", "Bangalore"),
                    "urgency": r_dict.get("urgency", "Medium")
                })
    conn.close()

    matches.sort(key=lambda x: x["match_score"], reverse=True)
    return jsonify({"matches": matches, "count": len(matches)}), 200


@app.route("/api/matches", methods=["GET"])
def get_matches():
    if "user_id" not in session:
        return err("Authentication required.", 401)
    return run_matches()


@app.route("/api/matches/select", methods=["POST"])
def select_match():
    """Select an NGO / match to initiate pickup & fulfillment."""
    if "user_id" not in session or session.get("user_role") != "user":
        return err("Donor authentication required.", 401)

    d = request.get_json(force=True)
    donation_id = d.get("donation_id")
    request_id = d.get("request_id")
    try:
        qty = int(d.get("quantity", 1))
    except (TypeError, ValueError):
        return err("Quantity must be a valid number.")

    conn = get_db()
    don = conn.execute(
        "SELECT * FROM donations WHERE id = ? AND user_id = ?",
        (donation_id, session["user_id"])
    ).fetchone()
    req = conn.execute(
        "SELECT * FROM donation_requests WHERE id = ? AND status = 'Active'",
        (request_id,)
    ).fetchone()

    if not don or not req:
        conn.close()
        return err("Referenced donation or NGO request was not found.", 404)

    reserved_donation = conn.execute("""
        SELECT COALESCE(SUM(quantity), 0)
        FROM match_fulfillments
        WHERE donation_id = ? AND status IN ('Matched', 'Pickup Scheduled', 'Received', 'Proof Uploaded')
    """, (donation_id,)).fetchone()[0]
    if qty <= 0 or qty > don["available_qty"] - reserved_donation:
        conn.close()
        return err("Donation quantity exceeds the available unreserved quantity.")
    reserved = conn.execute("""
        SELECT COALESCE(SUM(quantity), 0)
        FROM match_fulfillments
        WHERE request_id = ? AND status IN ('Matched', 'Pickup Scheduled', 'Received', 'Proof Uploaded')
    """, (request_id,)).fetchone()[0]
    if qty > req["quantity"] - reserved:
        conn.close()
        return err("Donation quantity exceeds the NGO request's remaining unreserved quantity.")

    score = calculate_match_score(dict(don), dict(req))
    if score < 55:
        conn.close()
        return err("The donation item does not match the selected NGO request.", 409)

    cur = conn.cursor()
    cur.execute("""
        INSERT INTO match_fulfillments (
            donation_id, request_id, donor_id, donor_name, ngo_id, ngo_name,
            item_name, category, quantity, unit, match_score, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Matched', ?)
    """, (
        don["id"], req["id"], don["user_id"], don["donor_name"],
        req["ngo_id"], req["ngo_name"], don["item_name"], don["category"],
        qty, don["unit"], score, f"Match confirmed between {don['donor_name']} and {req['ngo_name']}"
    ))
    f_id = cur.lastrowid
    record_fulfillment_event(
        conn, f_id, "Matched", "donation_confirmed", session["user_id"], "user",
        f"Donor confirmed {qty} {don['unit']} for {req['ngo_name']}."
    )
    conn.commit()
    conn.close()

    # Send notifications
    add_notification(
        don["user_id"], "user",
        "NGO Selected & Match Confirmed",
        f"You selected {req['ngo_name']} for {qty} {don['item_name']}. Please schedule a pickup time.",
        notif_type="match", link_tab="pickups"
    )
    add_notification(
        req["ngo_id"], "ngo",
        "New Match Selected by Donor",
        f"{don['donor_name']} matched {qty} {don['item_name']} for your request. Pickup will be scheduled soon.",
        notif_type="match", link_tab="matched"
    )

    return ok("Match confirmed successfully! Ready to schedule pickup.", fulfillment_id=f_id)


# ─── Workflow Execution: Schedule, Receive, Proof, Confirm ─────────────────────

@app.route("/api/fulfillments", methods=["GET"])
def get_fulfillments():
    if "user_id" not in session:
        return err("Authentication required.", 401)

    uid = session["user_id"]
    role = session.get("user_role")

    conn = get_db()
    if role == "user":
        rows = conn.execute("""
            SELECT f.*, u.email AS donor_email,
                   (SELECT GROUP_CONCAT(status || '|' || action || '|' || actor_role || '|' || created_at, char(10))
                    FROM fulfillment_events e WHERE e.fulfillment_id = f.id) AS status_history
            FROM match_fulfillments f
            LEFT JOIN users u ON u.id = f.donor_id
            WHERE f.donor_id = ?
            ORDER BY f.id DESC
        """, (uid,)).fetchall()
    elif role == "ngo":
        rows = conn.execute("""
            SELECT f.*, u.email AS donor_email,
                   (SELECT GROUP_CONCAT(status || '|' || action || '|' || actor_role || '|' || created_at, char(10))
                    FROM fulfillment_events e WHERE e.fulfillment_id = f.id) AS status_history
            FROM match_fulfillments f
            LEFT JOIN users u ON u.id = f.donor_id
            WHERE f.ngo_id = ?
            ORDER BY f.id DESC
        """, (uid,)).fetchall()
    else:
        rows = conn.execute("""
            SELECT f.*, u.email AS donor_email,
                   (SELECT GROUP_CONCAT(status || '|' || action || '|' || actor_role || '|' || created_at, char(10))
                    FROM fulfillment_events e WHERE e.fulfillment_id = f.id) AS status_history
            FROM match_fulfillments f
            LEFT JOIN users u ON u.id = f.donor_id
            ORDER BY f.id DESC
        """).fetchall()
    conn.close()

    return jsonify({"fulfillments": [dict(r) for r in rows]}), 200


@app.route("/api/fulfillments/<int:f_id>/schedule-pickup", methods=["POST"])
def schedule_pickup(f_id):
    if "user_id" not in session or session.get("user_role") != "user":
        return err("Donor authentication required.", 401)

    d = request.get_json(force=True)
    p_date = d.get("pickupDate", "").strip()
    p_time = d.get("pickupTime", "").strip()
    p_addr = d.get("pickupAddress", "").strip()
    p_phone = d.get("contactPhone", "").strip()
    notes = d.get("notes", "").strip()

    if not p_date or not p_addr:
        return err("Pickup date and pickup address are required.")

    conn = get_db()
    f = conn.execute(
        "SELECT * FROM match_fulfillments WHERE id = ? AND donor_id = ?",
        (f_id, session["user_id"])
    ).fetchone()
    if not f:
        conn.close()
        return err("Fulfillment record not found.", 404)
    if f["status"] not in ("Matched", "Pickup Scheduled") or f["pickup_confirmed_at"]:
        conn.close()
        return err("Pickup details can only be scheduled or changed before the NGO confirms pickup.", 409)

    city = d.get("city", "").strip()
    state = d.get("state", "").strip()
    parts = [p for p in [p_addr, city, state] if p]
    full_address = ", ".join(parts) if parts else p_addr

    conn.execute("""
        UPDATE match_fulfillments
        SET status = 'Pickup Scheduled', pickup_date = ?, pickup_time = ?,
            city = ?, state = ?, pickup_address = ?, contact_phone = ?,
            notes = ?, pickup_confirmed_at = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    """, (p_date, p_time, city, state, full_address, p_phone, notes, f_id))
    action = "pickup_rescheduled" if f["status"] == "Pickup Scheduled" else "pickup_requested"
    record_fulfillment_event(
        conn, f_id, "Pickup Scheduled", action, session["user_id"], "user",
        f"Donor requested pickup on {p_date} ({p_time}) at {full_address}."
    )
    conn.commit()
    conn.close()

    location_str = f" in {city}, {state}" if (city or state) else ""
    add_notification(
        f["donor_id"], "user",
        "Pickup Request Submitted",
        f"Your pickup request for {f['item_name']} on {p_date} ({p_time}) was sent to {f['ngo_name']} for confirmation.",
        notif_type="pickup", link_tab="pickups"
    )
    add_notification(
        f["ngo_id"], "ngo",
        "Pickup Request Needs Confirmation",
        f"{f['donor_name']} requested pickup for {f['item_name']} on {p_date} ({p_time}) at {full_address}{location_str}. Confirm the pickup to proceed.",
        notif_type="pickup", link_tab="matched"
    )
    return ok("Pickup request submitted to the NGO for confirmation.", status="Pickup Scheduled")


@app.route("/api/fulfillments/<int:f_id>/cancel", methods=["POST"])
def cancel_fulfillment(f_id):
    if "user_id" not in session or session.get("user_role") != "user":
        return err("Donor authentication required.", 401)

    conn = get_db()
    conn.execute("BEGIN IMMEDIATE")
    fulfillment = conn.execute(
        "SELECT * FROM match_fulfillments WHERE id = ? AND donor_id = ?",
        (f_id, session["user_id"])
    ).fetchone()
    if not fulfillment:
        conn.close()
        return err("Pickup record not found.", 404)
    if fulfillment["status"] not in ("Matched", "Pickup Scheduled"):
        conn.close()
        return err("Only a pending or scheduled pickup can be cancelled.", 409)
    if fulfillment["pickup_confirmed_at"]:
        conn.close()
        return err("The NGO has confirmed this pickup. Contact the NGO to coordinate a change.", 409)

    conn.execute("""
        UPDATE match_fulfillments
        SET status = 'Cancelled', updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND donor_id = ? AND status IN ('Matched', 'Pickup Scheduled')
            AND pickup_confirmed_at IS NULL
    """, (f_id, session["user_id"]))
    record_fulfillment_event(
        conn, f_id, "Cancelled", "pickup_cancelled", session["user_id"], "user",
        f"Donor cancelled the pickup request for {fulfillment['item_name']} with {fulfillment['ngo_name']}."
    )
    conn.commit()
    conn.close()

    add_notification(
        fulfillment["ngo_id"], "ngo", "Pickup Cancelled by Donor",
        f"{fulfillment['donor_name']} cancelled the pickup for {fulfillment['item_name']}. The reserved quantity is available again.",
        notif_type="pickup", link_tab="matched"
    )
    return ok("Pickup cancelled. The item and NGO request are available for matching again.", status="Cancelled")


@app.route("/api/fulfillments/<int:f_id>/confirm-pickup", methods=["POST"])
def confirm_pickup(f_id):
    if "user_id" not in session or session.get("user_role") != "ngo":
        return err("NGO authentication required.", 401)

    conn = get_db()
    f = conn.execute(
        "SELECT * FROM match_fulfillments WHERE id = ? AND ngo_id = ?",
        (f_id, session["user_id"])
    ).fetchone()
    if f is None:
        conn.close()
        return err("Fulfillment record not found.", 404)
    if f["status"] != "Pickup Scheduled":
        conn.close()
        return err("Only a scheduled pickup can be confirmed.", 409)
    if f["pickup_confirmed_at"]:
        conn.close()
        return err("Pickup has already been confirmed.", 409)

    conn.execute("""
        UPDATE match_fulfillments
        SET pickup_confirmed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND status = 'Pickup Scheduled' AND pickup_confirmed_at IS NULL
    """, (f_id,))
    record_fulfillment_event(
        conn, f_id, "Pickup Scheduled", "pickup_confirmed", session["user_id"], "ngo",
        f"NGO confirmed pickup for {f['pickup_date']} ({f['pickup_time']})."
    )
    conn.commit()
    conn.close()

    add_notification(
        f["donor_id"], "user", "Pickup Confirmed by NGO",
        f"{f['ngo_name']} confirmed pickup for {f['item_name']} on {f['pickup_date']} ({f['pickup_time']}).",
        notif_type="pickup", link_tab="pickups"
    )
    add_notification(
        f["ngo_id"], "ngo", "Pickup Confirmed",
        f"Pickup for {f['item_name']} with {f['donor_name']} is confirmed.",
        notif_type="pickup", link_tab="matched"
    )
    return ok("Pickup confirmed.", status="Pickup Scheduled", pickup_confirmed=True)


@app.route("/api/fulfillments/<int:f_id>/receive", methods=["POST"])
def receive_items(f_id):
    if "user_id" not in session or session.get("user_role") != "ngo":
        return err("NGO authentication required.", 401)

    conn = get_db()
    f = conn.execute(
        "SELECT * FROM match_fulfillments WHERE id = ? AND ngo_id = ?",
        (f_id, session["user_id"])
    ).fetchone()
    if not f:
        conn.close()
        return err("Fulfillment record not found.", 404)
    if f["status"] != "Pickup Scheduled" or not f["pickup_confirmed_at"]:
        conn.close()
        return err("The NGO must confirm the pickup before marking items received.", 409)

    conn.execute("""
        UPDATE match_fulfillments
        SET status = 'Received', updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND status = 'Pickup Scheduled'
    """, (f_id,))
    record_fulfillment_event(
        conn, f_id, "Received", "items_received", session["user_id"], "ngo",
        f"NGO confirmed receipt of the scheduled donation of {f['quantity']} units."
    )
    conn.commit()
    conn.close()

    # Notifications
    add_notification(
        f["donor_id"], "user",
        "Items Received",
        f"{f['quantity']} units of {f['item_name']} were collected and marked received by {f['ngo_name']}.",
        notif_type="received", link_tab="pickups"
    )
    add_notification(
        f["ngo_id"], "ngo",
        "Items Received",
        f"Items {f['item_name']} marked as received. Upload a handover photo and actual received quantity.",
        notif_type="received", link_tab="matched"
    )

    return ok("Items marked as received!", status="Received")


@app.route("/api/fulfillments/<int:f_id>/upload-proof", methods=["POST"])
def upload_proof(f_id):
    if "user_id" not in session or session.get("user_role") != "ngo":
        return err("NGO authentication required.", 401)

    d = request.get_json(force=True)
    proof_image = d.get("proofImage", "").strip()
    proof_notes = d.get("proofNotes", "").strip()
    try:
        quantity_received = int(d.get("quantityReceived", 0))
    except (TypeError, ValueError):
        return err("Received quantity must be a valid number.")

    if not proof_image:
        return err("Proof image is required.")
    if quantity_received <= 0:
        return err("Received quantity must be greater than zero.")

    conn = get_db()
    f = conn.execute(
        "SELECT * FROM match_fulfillments WHERE id = ? AND ngo_id = ?",
        (f_id, session["user_id"])
    ).fetchone()
    if not f:
        conn.close()
        return err("Fulfillment record not found.", 404)
    if f["status"] != "Received":
        conn.close()
        return err("Proof can only be uploaded after the NGO marks the donation received.", 409)
    if quantity_received > f["quantity"]:
        conn.close()
        return err("Received quantity cannot exceed the matched donation quantity.")

    conn.execute("""
        UPDATE match_fulfillments
        SET status = 'Proof Uploaded', proof_image = ?, proof_notes = ?,
            quantity_received = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND status = 'Received'
    """, (proof_image, proof_notes, quantity_received, f_id))
    record_fulfillment_event(
        conn, f_id, "Proof Uploaded", "proof_uploaded", session["user_id"], "ngo",
        f"NGO uploaded collection proof and recorded {quantity_received} units received. {proof_notes}"
    )
    conn.commit()
    conn.close()

    # Notifications
    add_notification(
        f["donor_id"], "user",
        "Proof of Delivery Uploaded",
        f"Handover proof uploaded for {f['item_name']}. Ready for receipt confirmation.",
        notif_type="proof", link_tab="pickups"
    )
    add_notification(
        f["ngo_id"], "ngo",
        "Proof of Delivery Uploaded",
        f"Handover proof successfully uploaded for {f['item_name']}. Awaiting receipt confirmation.",
        notif_type="proof", link_tab="matched"
    )

    return ok("Handover proof uploaded successfully!", status="Proof Uploaded")


@app.route("/api/fulfillments/<int:f_id>/confirm-receipt", methods=["POST"])
def confirm_receipt(f_id):
    if "user_id" not in session or session.get("user_role") != "ngo":
        return err("NGO authentication required.", 401)

    conn = get_db()
    f = conn.execute(
        "SELECT * FROM match_fulfillments WHERE id = ? AND ngo_id = ?",
        (f_id, session["user_id"])
    ).fetchone()
    if not f:
        conn.close()
        return err("Fulfillment record not found.", 404)
    if f["status"] != "Proof Uploaded" or not f["proof_image"] or not f["quantity_received"]:
        conn.close()
        return err("Donation can only be completed after receipt and proof are recorded.", 409)

    receipt_no = f["receipt_no"] or f"REC-{datetime.now().strftime('%Y%m%d')}-{random.randint(100, 999)}"
    conn.execute("""
        UPDATE match_fulfillments
        SET status = 'Completed', receipt_no = ?, receipt_confirmed_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND status = 'Proof Uploaded'
    """, (receipt_no, f_id))
    record_fulfillment_event(
        conn, f_id, "Completed", "donation_completed", session["user_id"], "ngo",
        f"NGO verified proof and completed receipt {receipt_no}."
    )

    received_qty = f["quantity_received"]
    req = conn.execute("SELECT * FROM donation_requests WHERE id = ?", (f["request_id"],)).fetchone()
    if req:
        new_req_qty = max(0, req["quantity"] - received_qty)
        new_req_status = "Fulfilled" if new_req_qty == 0 else "Active"
        conn.execute("UPDATE donation_requests SET quantity = ?, status = ? WHERE id = ?", (new_req_qty, new_req_status, f["request_id"]))

    # Update donor inventory and award one point for each unit received.
    don = conn.execute("SELECT * FROM donations WHERE id = ?", (f["donation_id"],)).fetchone()
    if don:
        new_avail_qty = max(0, don["available_qty"] - received_qty)
        new_matched_qty = don["matched_qty"] + received_qty
        new_don_status = "Fully Matched" if new_avail_qty == 0 else "Partially Matched"
        conn.execute("""
            UPDATE donations
            SET available_qty = ?, matched_qty = ?, status = ?
            WHERE id = ?
        """, (new_avail_qty, new_matched_qty, new_don_status, f["donation_id"]))
    conn.execute("""
        INSERT INTO ngo_inventory (ngo_id, item_name, category, quantity, unit)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(ngo_id, item_name, category, unit)
        DO UPDATE SET quantity = ngo_inventory.quantity + excluded.quantity,
                      updated_at = CURRENT_TIMESTAMP
    """, (f["ngo_id"], f["item_name"], f["category"], received_qty, f["unit"] or "unit"))
    conn.execute(
        "UPDATE users SET reward_points = reward_points + ? WHERE id = ?",
        (received_qty, f["donor_id"])
    )

    conn.commit()
    conn.close()

    # Notifications
    add_notification(
        f["donor_id"], "user",
        "Donation Confirmed & Completed 🎉",
        f"Receipt {receipt_no} confirmed! {received_qty} units of {f['item_name']} were delivered to {f['ngo_name']}. You earned {received_qty} reward points.",
        notif_type="completed", link_tab="confirmed_pickups"
    )
    add_notification(
        f["ngo_id"], "ngo",
        "Donation Receipt Confirmed 🎉",
        f"Successfully confirmed receipt of {received_qty} {f['item_name']} from {f['donor_name']}. Request progress and inventory updated.",
        notif_type="completed", link_tab="my_requests"
    )

    return ok("Receipt confirmed! Donation workflow successfully completed.", status="Completed", receipt_no=receipt_no, reward_points_earned=received_qty)


@app.route("/api/ngo/inventory", methods=["GET"])
def ngo_get_inventory():
    if "user_id" not in session or session.get("user_role") != "ngo":
        return err("NGO authentication required.", 401)

    conn = get_db()
    rows = conn.execute(
        "SELECT item_name, category, quantity, unit, updated_at FROM ngo_inventory WHERE ngo_id = ? ORDER BY item_name",
        (session["user_id"],)
    ).fetchall()
    conn.close()
    return jsonify({"inventory": [dict(row) for row in rows]}), 200


# ─── NGO endpoints ────────────────────────────────────────────────────────────

@app.route("/api/ngo/signup", methods=["POST"])
def ngo_signup():
    d        = request.get_json(force=True)
    ngo_name = d.get("ngoName","").strip()
    email    = d.get("email","").strip().lower()
    password = d.get("password","")
    confirm  = d.get("confirmPassword","")
    reg_number = d.get("regNumber", "").strip()
    phone = d.get("phone", "").strip()
    website = d.get("website", "").strip()
    description = d.get("description", "").strip()
    address = d.get("address", "").strip()
    city = d.get("city", "").strip()
    state = d.get("state", "").strip()
    pincode = d.get("pincode", "").strip()

    if not ngo_name or not email or not password or not reg_number or not phone:
        return err("NGO name, registration number, email, phone and password are required.")
    if not description or not address or not city or not state or not pincode:
        return err("Organisation description and complete address are required.")
    if password != confirm:
        return err("Passwords do not match.")
    if len(password) < 8:
        return err("Password must be at least 8 characters.")

    conn = get_db()
    try:
        conn.execute(
            """INSERT INTO ngos
               (name, email, password, status, reg_number, phone, website, description, address, city, state, pincode)
               VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                ngo_name, email, generate_password_hash(password), reg_number, phone,
                website, description, address, city, state, pincode,
            )
        )
        conn.commit()
    except sqlite3.IntegrityError:
        return err("An NGO with that email already exists.", 409)
    conn.close()
    return ok("NGO registered! Your registration is pending admin approval.")


@app.route("/api/ngo/login", methods=["POST"])
def ngo_login():
    d     = request.get_json(force=True)
    email = d.get("email","").strip().lower()
    pw    = d.get("password","")

    conn = get_db()
    row  = conn.execute("SELECT * FROM ngos WHERE LOWER(email)=?", (email,)).fetchone()
    conn.close()

    if not row or not check_password_hash(row["password"], pw):
        return err("Invalid email or password.", 401)

    status = row["status"]
    if status == "pending":
        return err("Your NGO is awaiting admin approval. Please check back soon.", 403)
    if status == "denied":
        reason = row["denial_reason"] or "No reason provided."
        return err(f"Your NGO registration has been denied. Reason: {reason}", 403)

    session.clear()
    session["user_id"]   = row["id"]
    session["user_name"] = row["name"]
    session["user_role"] = "ngo"

    return ok("Login successful.", user={"name": row["name"], "email": row["email"], "role": "ngo"})


# ─── NGO Donation Request endpoints ──────────────────────────────────────────

@app.route("/api/ngo/requests", methods=["GET"])
def ngo_get_requests():
    if "user_id" not in session or session.get("user_role") != "ngo":
        return err("NGO authentication required.", 401)
    
    ngo_id = session["user_id"]
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM donation_requests WHERE ngo_id = ? ORDER BY id DESC",
        (ngo_id,)
    ).fetchall()

    result = []
    for r in rows:
        r_dict = dict(r)
        fulfilled = conn.execute(
            "SELECT COALESCE(SUM(COALESCE(quantity_received, quantity)), 0) FROM match_fulfillments WHERE request_id = ? AND status = 'Completed'",
            (r_dict["id"],)
        ).fetchone()[0]
        r_dict["fulfilled_quantity"] = fulfilled
        result.append(r_dict)
    conn.close()

    return jsonify({"requests": result}), 200


@app.route("/api/ngo/requests", methods=["POST"])
def ngo_create_request():
    if "user_id" not in session or session.get("user_role") != "ngo":
        return err("NGO authentication required.", 401)

    d = request.get_json(force=True)
    item_name = d.get("itemName", "").strip()
    category = d.get("category", "").strip()
    quantity = d.get("quantity")
    urgency = d.get("urgency", "Medium").strip()
    needed_by = d.get("neededBy", "").strip()
    location = d.get("location", "").strip()
    notes = d.get("notes", "").strip()

    if not item_name:
        return err("Item selection/name is required.")
    if not quantity:
        return err("Quantity required is missing.")
    try:
        qty_num = int(quantity)
        if qty_num <= 0:
            return err("Quantity must be greater than 0.")
    except (ValueError, TypeError):
        return err("Quantity must be a valid number.")
    if not location:
        return err("Delivery/pickup location is required.")

    ngo_id = session["user_id"]
    ngo_name = session.get("user_name", "Registered NGO")

    conn = get_db()
    cur = conn.cursor()
    cur.execute("""
        INSERT INTO donation_requests (ngo_id, ngo_name, item_name, category, quantity, urgency, needed_by, location, notes, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')
    """, (ngo_id, ngo_name, item_name, category or "General", qty_num, urgency, needed_by, location, notes))
    conn.commit()
    req_id = cur.lastrowid
    conn.close()

    return ok("Donation request submitted successfully!", request_id=req_id)


@app.route("/api/ngo/requests/<int:req_id>", methods=["DELETE"])
def ngo_delete_request(req_id):
    if "user_id" not in session or session.get("user_role") != "ngo":
        return err("NGO authentication required.", 401)

    ngo_id = session["user_id"]
    conn = get_db()
    conn.execute("DELETE FROM donation_requests WHERE id = ? AND ngo_id = ?", (req_id, ngo_id))
    conn.commit()
    conn.close()
    return ok("Request cancelled successfully.")



# ─── Admin login ──────────────────────────────────────────────────────────────

@app.route("/api/admin/login", methods=["POST"])
def admin_login():
    d     = request.get_json(force=True)
    email = d.get("email","").strip().lower()
    pw    = d.get("password","")

    conn = get_db()
    row  = conn.execute("SELECT * FROM admins WHERE LOWER(email)=?", (email,)).fetchone()
    conn.close()

    if not row or not check_password_hash(row["password"], pw):
        return err("Invalid credentials.", 401)

    session.clear()
    session["user_id"]   = row["id"]
    session["user_name"] = row["name"]
    session["user_role"] = "admin"

    return ok("Login successful.", user={"name": row["name"], "email": row["email"], "role": "admin"})


# ─── Admin management routes ──────────────────────────────────────────────────

@app.route("/api/admin/users", methods=["GET"])
def admin_list_users():
    guard = require_admin()
    if guard: return guard

    conn = get_db()
    rows = conn.execute(
        "SELECT id, name, email, status, denial_reason FROM users ORDER BY id DESC"
    ).fetchall()
    conn.close()
    return jsonify({"users": [dict(r) for r in rows]}), 200


@app.route("/api/admin/ngos", methods=["GET"])
def admin_list_ngos():
    guard = require_admin()
    if guard: return guard

    conn = get_db()
    rows = conn.execute(
        "SELECT id, name, email, status, denial_reason FROM ngos ORDER BY id DESC"
    ).fetchall()
    conn.close()
    return jsonify({"ngos": [dict(r) for r in rows]}), 200


@app.route("/api/admin/donation-tracking", methods=["GET"])
@app.route("/api/admin/donations", methods=["GET"])
def admin_donation_tracking():
    guard = require_admin()
    if guard:
        return guard

    conn = get_db()
    fulfillments = conn.execute("""
        SELECT
            mf.id,
            mf.donor_name,
            mf.ngo_name,
            mf.item_name,
            mf.category,
            mf.quantity AS matched_quantity,
            COALESCE(mf.quantity_received, 0) AS received_quantity,
            mf.status,
            mf.receipt_no,
            mf.created_at,
            mf.updated_at,
            d.original_qty,
            d.available_qty,
            d.unit,
            dr.quantity AS ngo_request_remaining,
            dr.status AS ngo_request_status
        FROM match_fulfillments mf
        LEFT JOIN donations d ON d.id = mf.donation_id
        LEFT JOIN donation_requests dr ON dr.id = mf.request_id
        ORDER BY mf.created_at DESC, mf.id DESC
    """).fetchall()

    rows = []
    total_matched = 0
    total_received = 0
    total_remaining = 0

    for row in fulfillments:
        data = dict(row)
        matched = int(data["matched_quantity"] or 0)
        received = int(data["received_quantity"] or 0)
        is_completed = data["status"] == "Completed"
        if not is_completed:
            received = 0

        available = data["available_qty"]
        if available is None:
            remaining = max(0, matched - received)
        else:
            remaining = max(0, int(available))

        delivered = received if is_completed else 0
        total_matched += matched
        total_received += delivered
        total_remaining += remaining

        data["donated_quantity"] = delivered
        data["remaining_quantity"] = remaining
        data["unit"] = data["unit"] or "unit"
        rows.append(data)

    conn.close()
    return jsonify({
        "donations": rows,
        "summary": {
            "records": len(rows),
            "total_matched": total_matched,
            "total_donated": total_received,
            "total_remaining": total_remaining,
        }
    }), 200


@app.route("/api/admin/users/<int:uid>/approve", methods=["POST"])
def admin_approve_user(uid):
    guard = require_admin()
    if guard: return guard

    conn = get_db()
    conn.execute(
        "UPDATE users SET status='approved', denial_reason=NULL WHERE id=?", (uid,)
    )
    conn.commit()
    conn.close()
    return ok("Donor approved.")


@app.route("/api/admin/users/<int:uid>/deny", methods=["POST"])
def admin_deny_user(uid):
    guard = require_admin()
    if guard: return guard

    d      = request.get_json(force=True)
    reason = d.get("reason","").strip() or "No reason provided."

    conn = get_db()
    conn.execute(
        "UPDATE users SET status='denied', denial_reason=? WHERE id=?", (reason, uid)
    )
    conn.commit()
    conn.close()
    return ok("Donor denied.")


@app.route("/api/admin/ngos/<int:nid>/approve", methods=["POST"])
def admin_approve_ngo(nid):
    guard = require_admin()
    if guard: return guard

    conn = get_db()
    conn.execute(
        "UPDATE ngos SET status='approved', denial_reason=NULL WHERE id=?", (nid,)
    )
    conn.commit()
    conn.close()
    return ok("NGO approved.")


@app.route("/api/admin/ngos/<int:nid>/deny", methods=["POST"])
def admin_deny_ngo(nid):
    guard = require_admin()
    if guard: return guard

    d      = request.get_json(force=True)
    reason = d.get("reason","").strip() or "No reason provided."

    conn = get_db()
    conn.execute(
        "UPDATE ngos SET status='denied', denial_reason=? WHERE id=?", (reason, nid)
    )
    conn.commit()
    conn.close()
    return ok("NGO denied.")


# ─── Shared endpoints ─────────────────────────────────────────────────────────

@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return ok("Logged out successfully.")


@app.route("/api/me", methods=["GET"])
def me():
    if "user_id" not in session:
        return err("Not authenticated.", 401)
    if session.get("user_role") == "ngo":
        conn = get_db()
        row = conn.execute(
            """SELECT id, name, email, status, reg_number, phone, website, description,
                      address, city, state, pincode
               FROM ngos WHERE id = ?""",
            (session["user_id"],),
        ).fetchone()
        conn.close()
        if row is None:
            session.clear()
            return err("NGO account not found. Please sign in again.", 401)
        return jsonify({"user": {"role": "ngo", **dict(row)}}), 200
    if session.get("user_role") != "user":
        return jsonify({
            "user": {
                "id": session["user_id"],
                "name": session.get("user_name", ""),
                "email": session.get("user_email", ""),
                "role": session.get("user_role"),
            }
        }), 200
    conn = get_db()
    row = conn.execute(
        "SELECT id, name, email, reward_points FROM users WHERE id = ?",
        (session["user_id"],)
    ).fetchone()
    conn.close()
    if row is None:
        session.clear()
        return err("Donor account not found. Please sign in again.", 401)
    return jsonify({"user": {"role": "user", **dict(row)}}), 200


# ─── Entry point ──────────────────────────────────────────────────────────────

@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "Donation System API is running",
        "status": "success"
    })

if __name__ == "__main__":
    init_db()
    app.run(debug=True, port=5000, use_reloader=False)
