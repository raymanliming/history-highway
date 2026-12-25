# -*- coding: utf-8 -*-
"""真实神经语音生成器：按 sample 生成播客分幕 + 费曼参考答案音频。
用法：python data/gen_audio.py A  或  python data/gen_audio.py B
绝不伪造音频；失败则如实报错。"""
import sys, os, json, base64, subprocess, tempfile, asyncio
import edge_tts, imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
SAMPLE = sys.argv[1].upper()
assert SAMPLE in ('A', 'B')
DATA_JS = 'data/content.js'
OUT_DIR = 'data/audio'
MAP_FILE = 'data/audio-map.json'
VOICE = 'zh-CN-XiaoyiNeural'   # 单声线：活泼女声
RATE = '+8%'
PITCH = '+12Hz'

# 从 content.js 提取 window.HH_DATA = {...};
raw = open(DATA_JS, encoding='utf-8').read()
js = raw[raw.find('{'):raw.rfind('}') + 1]
DATA = json.loads(js)
S = DATA['samples'][SAMPLE]

items = []
for act in S['podcast']['acts']:
    items.append((act['audioId'], 'podcast', '\n'.join(act['paragraphs'])))
    for pi, p in enumerate(act['paragraphs']):
        items.append((act['audioId'] + '_P' + str(pi), 'podcast_seg', p))
for q in S['feynman']:
    items.append((q['audioId'], 'feynman', q['answer']))

def compress(raw_bytes):
    with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as fin:
        fin.write(raw_bytes); ip = fin.name
    op = ip + '.out.mp3'
    subprocess.run([FF, '-y', '-loglevel', 'error', '-i', ip,
                    '-ac', '1', '-ar', '22050', '-b:a', '24k', op], check=True)
    comp = open(op, 'rb').read()
    os.remove(ip); os.remove(op)
    return comp

async def main():
    await asyncio.gather(*[_gen(i, aid, kind, text) for i,(aid,kind,text) in enumerate(items)])

async def _gen(i, aid, kind, text):
    comm = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
    buf = bytearray()
    async for chunk in comm.stream():
        if chunk['type'] == 'audio':
            buf.extend(chunk['data'])
    assert len(buf) > 0, f'空音频: {aid}'
    comp = compress(bytes(buf))
    fname = f'{aid}.mp3'
    open(os.path.join(OUT_DIR, fname), 'wb').write(comp)
    print(f'[{i+1}/{len(items)}] {aid} ({kind}) {len(comp)//1024}KB', flush=True)

asyncio.run(main())

# 更新 audio-map.json
amp = json.load(open(MAP_FILE, encoding='utf-8')) if os.path.exists(MAP_FILE) else {'version':'1.0','voice':VOICE,'policy':{},'audio':{}}
amp['policy'] = {
    'podcast': '单声线真实神经语音，按需加载，支持暂停/继续/停止/调速',
    'feynman': '参考答案优先真实神经语音；缺失时浏览器 SpeechSynthesis 降级',
    'parent': '家长长脚本默认显示文字，按需朗读（浏览器合成降级）'
}
for aid, kind, _ in items:
    amp['audio'][aid] = {
        'file': f'data/audio/{aid}.mp3',
        'kind': kind,
        'sample': SAMPLE,
        'voice': VOICE,
        'status': 'READY',
        'bytes': os.path.getsize(os.path.join(OUT_DIR, f'{aid}.mp3'))
    }
json.dump(amp, open(MAP_FILE, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('已更新 audio-map.json，当前音频条目:', len(amp['audio']))
