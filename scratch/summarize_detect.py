import json
from pathlib import Path

def main():
    try:
        content = Path('graphify-out/.graphify_detect.json').read_text(encoding='utf-16')
        data = json.loads(content)
        print(f"Total files: {data.get('total_files')}")
        print(f"Total words: {data.get('total_words')}")
        files = data.get('files', {})
        for cat, list_files in files.items():
            if list_files:
                print(f"  {cat}: {len(list_files)} files")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == '__main__':
    main()
