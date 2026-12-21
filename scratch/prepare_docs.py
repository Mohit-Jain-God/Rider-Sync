import sys
from pathlib import Path

files = [
    'ai/RideSync_Architecture_Bible.txt',
    'ai/ARCHITECTURE_IN_RIDE_FEATURES.md'
]

output = ""
for f in files:
    output += f"\n\n--- START OF {f} ---\n\n"
    path = Path(f)
    if not path.exists():
        output += "Not found\n"
        continue
    raw = path.read_bytes()
    if raw.startswith(b'\xff\xfe'):
        content = raw.decode('utf-16le', 'replace')
    else:
        content = raw.decode('utf-8', 'replace')
    # Truncate if too long to save space, but let's keep a good chunk (e.g. 3000 chars)
    output += content[:4000]
    output += "\n\n...[TRUNCATED]...\n"

Path('scratch/temp_ai_docs.txt').write_text(output, encoding='utf-8')
