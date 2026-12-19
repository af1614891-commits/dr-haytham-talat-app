import os, json, time
import yt_dlp
import firebase_admin
from firebase_admin import credentials, firestore

CHANNELS = [
    ("ch1", "القناة الأولى", "https://www.youtube.com/@dr.haitham_talaat", 1),
    ("ch2", "القناة الثانية", "https://www.youtube.com/@ht90hh", 100),
]

sa_json = os.environ.get("FIREBASE_SERVICE_ACCOUNT", "").strip()
if not sa_json:
    raise RuntimeError("Missing FIREBASE_SERVICE_ACCOUNT secret")

cred = credentials.Certificate(json.loads(sa_json))
firebase_admin.initialize_app(cred)
db = firestore.client()

existing_ids = set(d.id for d in db.collection("ht_videos").stream())
ydl_opts = {
    "quiet": True,
    "extract_flat": True,
    "skip_download": True,
    "playlistend": 30,
    "extractor_args": {"youtube": {"lang": ["ar"]}},
    "http_headers": {"Accept-Language": "ar,ar-EG;q=0.9"},
}

now_ms = int(time.time() * 1000)
batch = db.batch()
ops = 0
added = 0

with yt_dlp.YoutubeDL(ydl_opts) as ydl:
    for prefix, label, base_url, order_base in CHANNELS:
        try:
            info = ydl.extract_info(f"{base_url}/videos", download=False)
            entries = [v for v in (info.get("entries", []) or []) if v and v.get("id")]
        except Exception as e:
            print(f"Skip {label}: {e}")
            continue
        for i, v in enumerate(entries):
            vid = v["id"]
            doc_id = f"yt_{vid}"
            if doc_id in existing_ids:
                continue
            title = (v.get("title") or "").strip()
            if not title or title in ("[Private video]", "[Deleted video]"):
                continue
            existing_ids.add(doc_id)
            batch.set(db.collection("ht_videos").document(doc_id), {
                "videoId": vid,
                "title": title,
                "topic": f"{label} - جديد",
                "series": f"{label} - جديد",
                "courseId": f"{prefix}_videos",
                "url": f"https://www.youtube.com/watch?v={vid}",
                "videoUrl": f"https://www.youtube.com/watch?v={vid}",
                "thumbUrl": f"https://img.youtube.com/vi/{vid}/hqdefault.jpg",
                "publishedAtMs": now_ms - (i * 1000),
                "createdAtMs": now_ms,
                "updatedAtMs": now_ms,
            }, merge=True)
            ops += 1
            added += 1
            if ops % 400 == 0:
                batch.commit()
                batch = db.batch()

if ops % 400 != 0:
    batch.commit()

print(f"Daily sync complete: added {added} new videos.")
