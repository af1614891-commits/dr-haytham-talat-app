#!/usr/bin/env python3
"""
سحب نصوص فيديوهات يوتيوب (Transcripts) بالتوقيت الزمني
وتجميعها في مقاطع جاهزة للبحث الذكي (RAG) داخل تطبيق مكتبة د. هيثم طلعت.

التثبيت:
    pip install youtube-transcript-api

الاستخدام:
    1) ضع روابط أو IDs الفيديوهات في قائمة VIDEO_URLS أو في ملف videos.txt (رابط في كل سطر).
    2) شغّل السكربت:
       python fetch_transcripts.py
    3) الناتج: ملف transcripts.json جاهز للرفع على GitHub أو Firebase.
"""

import json
import os
import re
import time
from typing import List, Dict, Optional

try:
    from youtube_transcript_api import YouTubeTranscriptApi
    from youtube_transcript_api._errors import (
        TranscriptsDisabled,
        NoTranscriptFound,
        VideoUnavailable,
    )
except ImportError:
    raise SystemExit(
        "المكتبة غير مثبتة. ثبّتها أولاً بالأمر:
"
        "    pip install youtube-transcript-api"
    )

# ------------------ الإعدادات ------------------
OUTPUT_FILE = "transcripts.json"
INPUT_TXT_FILE = "videos.txt"      # اختياري: ملف فيه رابط فيديو في كل سطر
CHUNK_SECONDS = 90                 # مدة كل مقطع بالثواني (دقيقة ونصف مناسب جداً للبحث)
PREFERRED_LANGS = ["ar", "ar-EG", "en"]

# يمكنك وضع روابط أو IDs الفيديوهات هنا مباشرةً
VIDEO_URLS = [
    # "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
]
# ------------------------------------------------


def extract_video_id(url_or_id: str) -> Optional[str]:
    s = (url_or_id or "").strip()
    if not s or s.startswith("#"):
        return None
    if re.fullmatch(r"[A-Za-z0-9_-]{11}", s):
        return s
    patterns = [
        r"(?:youtube\.com/watch\?v=|youtu\.be/|youtube\.com/embed/|youtube\.com/shorts/|youtube\.com/live/)([A-Za-z0-9_-]{11})",
        r"[?&]v=([A-Za-z0-9_-]{11})",
    ]
    for p in patterns:
        m = re.search(p, s)
        if m:
            return m.group(1)
    return None


def format_timestamp(seconds: float) -> str:
    sec = max(0, int(seconds))
    h, rem = divmod(sec, 3600)
    m, s = divmod(rem, 60)
    if h > 0:
        return f"{h:02d}:{m:02d}:{s:02d}"
    return f"{m:02d}:{s:02d}"


def load_video_ids() -> List[str]:
    raw_items = list(VIDEO_URLS)
    if os.path.exists(INPUT_TXT_FILE):
        with open(INPUT_TXT_FILE, "r", encoding="utf-8") as f:
            raw_items.extend(line.strip() for line in f)

    seen = set()
    ids = []
    for item in raw_items:
        vid = extract_video_id(item)
        if vid and vid not in seen:
            seen.add(vid)
            ids.append(vid)
    return ids


def fetch_raw_transcript(video_id: str) -> Optional[List[Dict]]:
    try:
        # يدعم الإصدارات الحديثة والقديمة من youtube-transcript-api
        api = YouTubeTranscriptApi()
        if hasattr(api, "fetch"):
            fetched = api.fetch(video_id, languages=PREFERRED_LANGS)
            return [
                {"text": snip.text, "start": snip.start, "duration": snip.duration}
                for snip in fetched
            ]
        return YouTubeTranscriptApi.get_transcript(video_id, languages=PREFERRED_LANGS)
    except (TranscriptsDisabled, NoTranscriptFound, VideoUnavailable):
        return None
    except Exception as e:
        print(f"  [!] خطأ غير متوقع مع {video_id}: {e}")
        return None


def chunk_transcript(video_id: str, entries: List[Dict], chunk_seconds: int = CHUNK_SECONDS) -> List[Dict]:
    if not entries:
        return []

    chunks = []
    current_texts = []
    chunk_start = float(entries[0].get("start", 0.0))

    for item in entries:
        text = re.sub(r"\s+", " ", str(item.get("text", ""))).strip()
        if not text:
            continue
        start = float(item.get("start", 0.0))

        if current_texts and (start - chunk_start) >= chunk_seconds:
            start_int = int(chunk_start)
            chunks.append({
                "videoId": video_id,
                "start": start_int,
                "timestamp": format_timestamp(start_int),
                "url": f"https://www.youtube.com/watch?v={video_id}&t={start_int}s",
                "text": " ".join(current_texts),
            })
            current_texts = []
            chunk_start = start

        current_texts.append(text)

    if current_texts:
        start_int = int(chunk_start)
        chunks.append({
            "videoId": video_id,
            "start": start_int,
            "timestamp": format_timestamp(start_int),
            "url": f"https://www.youtube.com/watch?v={video_id}&t={start_int}s",
            "text": " ".join(current_texts),
        })

    return chunks


def main():
    video_ids = load_video_ids()
    if not video_ids:
        print("لا توجد روابط فيديوهات. أضف الروابط في VIDEO_URLS أو في ملف videos.txt (رابط في كل سطر).")
        return

    all_chunks = []
    existing_ids = set()

    # تحميل البيانات السابقة لتجنب إعادة سحب نفس الفيديوهات
    if os.path.exists(OUTPUT_FILE):
        try:
            with open(OUTPUT_FILE, "r", encoding="utf-8") as f:
                old_data = json.load(f)
                if isinstance(old_data, list):
                    all_chunks = old_data
                    existing_ids = {item.get("videoId") for item in old_data if item.get("videoId")}
        except Exception:
            pass

    new_videos = 0
    for idx, vid in enumerate(video_ids, 1):
        if vid in existing_ids:
            print(f"[{idx}/{len(video_ids)}] تم تخطي {vid} (موجود مسبقاً)")
            continue

        print(f"[{idx}/{len(video_ids)}] جاري سحب نص الفيديو {vid} ...")
        entries = fetch_raw_transcript(vid)
        if not entries:
            print(f"  [-] لا يوجد نص (Transcript) متاح للفيديو {vid}")
            continue

        chunks = chunk_transcript(vid, entries, CHUNK_SECONDS)
        all_chunks.extend(chunks)
        existing_ids.add(vid)
        new_videos += 1
        print(f"  [+] تم إضافة {len(chunks)} مقطع")
        time.sleep(0.5)

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(all_chunks, f, ensure_ascii=False, indent=2)

    print(f"
تم الانتهاء! تمت إضافة {new_videos} فيديو جديد. إجمالي المقاطع في {OUTPUT_FILE}: {len(all_chunks)}")


if __name__ == "__main__":
    main()
