"""Deepseam — generate NPC voice lines offline with Kokoro-82M (kokoro-onnx).

    pip install kokoro-onnx soundfile          (plus ffmpeg on PATH)
    model files: github.com/thewh1teagle/kokoro-onnx/releases (model-files-v1.0):
      kokoro-v1.0.int8.onnx, voices-v1.0.bin
    node tools/voices/extract.mjs
    python tools/voices/generate.py --models /path/to/model/dir

Writes public/audio/voices/<id>.mp3 (mono, 48 kbps) and public/audio/voices/index.json
({ id: seconds }). Lines already rendered are skipped, so re-running only renders new text.
"""
import argparse, json, os, subprocess, sys, tempfile

VOICES = {               # British voices: an old timberman, a sharp smelter, a clipped captain
    'bram': ('bm_george', 0.92),
    'maren': ('bf_emma', 1.0),
    'garrick': ('bm_lewis', 0.96),
    # Duskhold
    'quartermaster': ('bf_isabella', 0.98),
    'alchemist': ('bf_lily', 1.0),
    'fence': ('bm_fable', 0.94),
    'tollguard': ('bm_daniel', 0.95),
}

def clean(text):
    t = text.replace('—', ', ').replace('–', ', ').replace('...', ', ')
    t = t.replace('[', '').replace(']', '')
    return ' '.join(t.split())

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--models', required=True)
    ap.add_argument('--root', default=os.path.join(os.path.dirname(__file__), '..', '..'))
    a = ap.parse_args()
    import soundfile as sf
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.join(a.models, 'kokoro-v1.0.int8.onnx'), os.path.join(a.models, 'voices-v1.0.bin'))
    lines = json.load(open(os.path.join(os.path.dirname(__file__), 'lines.json')))
    out_dir = os.path.join(a.root, 'public', 'audio', 'voices')
    os.makedirs(out_dir, exist_ok=True)
    index_path = os.path.join(out_dir, 'index.json')
    index = json.load(open(index_path)) if os.path.exists(index_path) else {}
    wanted = {l['id'] for l in lines}
    for i, l in enumerate(lines):
        mp3 = os.path.join(out_dir, l['id'] + '.mp3')
        if l['id'] in index and os.path.exists(mp3):
            continue
        voice, speed = VOICES[l['npc']]
        samples, sr = k.create(clean(l['text']), voice=voice, speed=speed, lang='en-gb')
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tmp:
            sf.write(tmp.name, samples, sr)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp.name, '-ac', '1', '-b:a', '48k', mp3], check=True)
            os.unlink(tmp.name)
        index[l['id']] = round(len(samples) / sr, 2)
        print(f'{i + 1}/{len(lines)} {l["id"]} {index[l["id"]]}s', flush=True)
    # Drop recordings for lines that no longer exist.
    for gone in [k_ for k_ in index if k_ not in wanted]:
        index.pop(gone)
        try: os.remove(os.path.join(out_dir, gone + '.mp3'))
        except FileNotFoundError: pass
    json.dump(index, open(index_path, 'w'), indent=0, sort_keys=True)
    print('done', len(index), 'lines')

if __name__ == '__main__':
    sys.exit(main())
