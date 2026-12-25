# -*- coding: utf-8 -*-
# [INPUT]: 依赖 edge-tts、imageio-ffmpeg 读取 data/content.js 按 SAMPLE 生成神经语音 mp3，写入 data/audio/ 与 data/audio-map.json
# [OUTPUT]: 按命令行样板代号（A—H 等任意 HH_DATA.samples 键）限流生成对应音频文件并更新映射条目
# [POS]: data/ 的音频生产工具，独立于前端运行时，需联网调用 edge-tts 接口，产物供 build_3.0.py 内嵌
# [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""真实神经语音生成器：按 sample 生成播客分幕 + 费曼参考答案音频。
用法：python data/gen_audio.py <样板代号>（如 A、B、F、H）
绝不伪造音频；失败则如实报错。"""
import sys, os, json, base64, subprocess, tempfile, asyncio
import edge_tts, imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
SAMPLE = sys.argv[1].upper()
DATA_JS = 'data/content.js'
OUT_DIR = 'data/audio'
MAP_FILE = 'data/audio-map.json'
VOICE = 'zh-CN-XiaoxiaoNeural'  # 单声线：温暖叙事女声（Warm / Novel，带入历史语境）
RATE = '+2%'
PITCH = '+0Hz'

# 从 content.js 提取 window.HH_DATA = {...};
raw = open(DATA_JS, encoding='utf-8').read()
js = raw[raw.find('{'):raw.rfind('}') + 1]
DATA = json.loads(js)
assert SAMPLE in DATA['samples']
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
                    '-ac', '1', '-ar', '44100', '-b:a', '48k', op], check=True)
    comp = open(op, 'rb').read()
    os.remove(ip); os.remove(op)
    return comp

CONCURRENCY = 4
MAX_ATTEMPTS = 3

async def main():
    sem = asyncio.Semaphore(CONCURRENCY)
    async def bounded(i, aid, kind, text):
        async with sem:
            await _gen(i, aid, kind, text)
    await asyncio.gather(*[bounded(i, aid, kind, text) for i,(aid,kind,text) in enumerate(items)])

async def _gen(i, aid, kind, text):
    buf = bytearray()
    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            comm = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
            async for chunk in comm.stream():
                if chunk['type'] == 'audio':
                    buf.extend(chunk['data'])
            break
        except Exception as e:
            if attempt >= MAX_ATTEMPTS:
                raise
            print(f'[{aid}] 第{attempt}次连接失败，稍后重试: {type(e).__name__}', flush=True)
            await asyncio.sleep(2 * attempt)
    assert len(buf) > 0, f'空音频: {aid}'
    comp = compress(bytes(buf))
    fname = f'{aid}.mp3'
    open(os.path.join(OUT_DIR, fname), 'wb').write(comp)
    print(f'[{i+1}/{len(items)}] {aid} ({kind}) {len(comp)//1024}KB', flush=True)

asyncio.run(main())

# 更新 audio-map.json
amp = json.load(open(MAP_FILE, encoding='utf-8')) if os.path.exists(MAP_FILE) else {'version':'1.0','voice':VOICE,'policy':{},'audio':{}}
amp['policy'] = {
    'voice': VOICE + '（温暖叙事，Warm/Novel）',
    'rate': RATE,
    'pitch': PITCH,
    'encoding': '单声道 44100Hz 48kbps MP3',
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
