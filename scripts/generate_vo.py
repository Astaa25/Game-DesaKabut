"""Generate soft, natural Indonesian Neural Voice Over MP3 clips for Desa Kabut.

Reads every static { id, text } entry from src/engine/narratorScripts.ts and
synthesizes two studio voice profiles:
  - public/audio/vo/gadis/{id}.mp3  (id-ID-GadisNeural, soft & warm)
  - public/audio/vo/ardi/{id}.mp3   (id-ID-ArdiNeural, calm & grounded)
"""

import asyncio
import re
import sys
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_TS = ROOT / "src" / "engine" / "narratorScripts.ts"
OUT_BASE = ROOT / "public" / "audio" / "vo"

PROFILES = {
    "gadis": {
        "voice": "id-ID-GadisNeural",
        "rate": "+10%",
        "pitch": "-3Hz",
    },
    "ardi": {
        "voice": "id-ID-ArdiNeural",
        "rate": "+9%",
        "pitch": "-4Hz",
    },
}


def parse_entries() -> list[tuple[str, str]]:
    content = SCRIPTS_TS.read_text(encoding="utf-8")
    # Match any object literal containing both id: '...' and text: '...'
    pattern = re.compile(
        r"\{[^{}]*?id:\s*'([^']+)'[^{}]*?text:\s*'([^']+)'[^{}]*?\}",
        re.DOTALL,
    )
    entries = pattern.findall(content)
    # Deduplicate while preserving order
    seen: set[str] = set()
    unique: list[tuple[str, str]] = []
    for clip_id, text in entries:
        if clip_id not in seen:
            seen.add(clip_id)
            unique.append((clip_id, text))
    return unique


async def generate_one(
    sem: asyncio.Semaphore,
    profile_name: str,
    cfg: dict[str, str],
    clip_id: str,
    text: str,
) -> None:
    out_dir = OUT_BASE / profile_name
    out_dir.mkdir(parents=True, exist_ok=True)
    out_file = out_dir / f"{clip_id}.mp3"
    if out_file.exists() and out_file.stat().st_size > 0 and "--force" not in sys.argv:
        return

    tmp_file = out_dir / f"{clip_id}.mp3.tmp"
    last_err: Exception | None = None
    for attempt in range(1, 5):
        try:
            async with sem:
                communicate = edge_tts.Communicate(
                    text=text,
                    voice=cfg["voice"],
                    rate=cfg["rate"],
                    pitch=cfg["pitch"],
                )
                await communicate.save(str(tmp_file))
            if tmp_file.exists() and tmp_file.stat().st_size > 0:
                tmp_file.replace(out_file)
                return
        except Exception as err:
            last_err = err
            if tmp_file.exists():
                tmp_file.unlink(missing_ok=True)
            await asyncio.sleep(1.2 * attempt)

    raise RuntimeError(f"Failed generating {profile_name}/{clip_id}: {last_err}")


async def main() -> None:
    entries = parse_entries()
    prefix = None
    if "--prefix" in sys.argv:
        idx = sys.argv.index("--prefix")
        if idx + 1 < len(sys.argv):
            prefix = sys.argv[idx + 1]
    if prefix:
        entries = [(cid, txt) for cid, txt in entries if cid.startswith(prefix)]

    print(f"Found {len(entries)} narrator script clips.")
    sem = asyncio.Semaphore(3)
    tasks = []
    for profile_name, cfg in PROFILES.items():
        for clip_id, text in entries:
            tasks.append(generate_one(sem, profile_name, cfg, clip_id, text))

    await asyncio.gather(*tasks)

    total_bytes = sum(
        p.stat().st_size for p in OUT_BASE.rglob("*.mp3") if p.is_file()
    )
    print(
        f"Generated {len(tasks)} audio files ({total_bytes / 1024:.1f} KB total) in {OUT_BASE}"
    )


if __name__ == "__main__":
    asyncio.run(main())
