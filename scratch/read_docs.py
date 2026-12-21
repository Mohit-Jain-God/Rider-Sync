import sys
from pathlib import Path

def safe_read(file_path):
    path = Path(file_path)
    if not path.exists():
        return f"File not found: {file_path}"
    
    raw = path.read_bytes()
    if raw.startswith(b'\xff\xfe'):
        return raw.decode('utf-16le', 'ignore')
    return raw.decode('utf-8', 'ignore')

files_to_read = [
    'ai/RideSync_Architecture_Bible.txt',
    'ai/MAP_SCREEN_UI_UX.md',
    'graphify-out/GRAPH_REPORT.md'
]

for f in files_to_read:
    print(f"--- START OF {f} ---")
    content = safe_read(f)
    # Print the first 2500 characters to avoid overwhelming output, we can read more if needed.
    print(content[:2500])
    if len(content) > 2500:
        print("... [TRUNCATED]")
    print(f"--- END OF {f} ---\n")
