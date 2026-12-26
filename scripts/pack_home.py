# [INPUT]: 依赖 Python 标准库 argparse/os/shutil/sys/time/zipfile/zlib，读取本脚本上级的项目根目录与视觉资产包目录
# [OUTPUT]: 无导出；刷新根目录视觉资产包文档 zip，生成项目完整备份与不含 git 的轻量备份两个 zip，并拷贝到目标盘（默认 F 盘根目录），退出码零表示成功
# [POS]: scripts/ 的跨机搬运打包脚本，供离线备份与换机继续开发调用，排除规则与既有手工包一致
# [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
import argparse, os, shutil, sys, time, zipfile, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARC_PREFIX = 'HISTORY_HIGHWAY'
ASSET_DIR = 'HISTORY_HIGHWAY_3.0_视觉资产包_首批'
SKIP_DIRS = {'node_modules', '__pycache__', '_cdp_profile', '_cdp_full', '.venv', 'venv'}
LIGHT_SKIP_TOP = {'.git', '.github'}
ZIP_SUFFIX = '.zip'
DOC_EXTS = ('.md', '.txt')
HTML_SUFFIX = '.html'
EXCLUDE_PREFIX = '11_带回家'
BACKUP_ZIP_PREFIXES = ('HISTORY_HIGHWAY_项目', 'HISTORY_HIGHWAY_带回家')
FULL_NAME = 'HISTORY_HIGHWAY_项目完整备份_%s.zip'
LIGHT_NAME = 'HISTORY_HIGHWAY_项目轻量备份_不含git_%s.zip'
DEFAULT_DEST = 'F:\\'


def emit(*parts):
    sys.stdout.write(' '.join(str(p) for p in parts) + '\n')


def refresh_asset_doc_zip():
    out = os.path.join(ROOT, ASSET_DIR + ZIP_SUFFIX)
    count = 0
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for dp, dns, fns in os.walk(os.path.join(ROOT, ASSET_DIR)):
            dns.sort()
            for fn in sorted(fns):
                if fn.lower().endswith(DOC_EXTS):
                    full = os.path.join(dp, fn)
                    z.write(full, os.path.relpath(full, ROOT).replace('\\', '/'))
                    count += 1
    return out, count


def collect(light):
    files = []
    for dp, dns, fns in os.walk(ROOT):
        rel_dir = os.path.relpath(dp, ROOT).replace('\\', '/')
        if rel_dir == '.':
            rel_dir = ''
        kept = []
        for d in sorted(dns):
            if d in SKIP_DIRS:
                continue
            if light and rel_dir == '' and d in LIGHT_SKIP_TOP:
                continue
            kept.append(d)
        dns[:] = kept
        for fn in sorted(fns):
            rel = (rel_dir + '/' + fn) if rel_dir else fn
            if fn.endswith('.pyc') or fn.startswith(EXCLUDE_PREFIX):
                continue
            if fn.endswith(ZIP_SUFFIX) and fn.startswith(BACKUP_ZIP_PREFIXES):
                continue
            if light and fn.lower().endswith(HTML_SUFFIX) and rel_dir in ('', 'backups'):
                continue
            files.append((os.path.join(dp, fn), ARC_PREFIX + '/' + rel))
    return files


def write_zip(out, files):
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=zlib.Z_DEFAULT_COMPRESSION, allowZip64=True) as z:
        for full, arc in files:
            z.write(full, arc)
    return os.path.getsize(out)


def main():
    ap = argparse.ArgumentParser(description='生成项目完整备份与轻量备份并拷贝到目标盘')
    ap.add_argument('--date', default=time.strftime('%Y%m%d'), help='包名日期后缀，默认当天')
    ap.add_argument('--dest', default=DEFAULT_DEST, help='拷贝目标目录，默认 F 盘根目录')
    ap.add_argument('--no-copy', action='store_true', help='只打包不拷贝')
    args = ap.parse_args()

    asset_zip, doc_count = refresh_asset_doc_zip()
    emit('资产包文档 zip:', os.path.basename(asset_zip), doc_count, 'entries', os.path.getsize(asset_zip), 'bytes')

    jobs = [(False, FULL_NAME % args.date), (True, LIGHT_NAME % args.date)]
    copied_all = True
    for light, name in jobs:
        out = os.path.join(ROOT, name)
        files = collect(light)
        started = time.time()
        size = write_zip(out, files)
        emit('DONE', name, len(files), 'entries', size, 'bytes', round(time.time() - started), 's')
        if args.no_copy:
            continue
        if not os.path.isdir(args.dest):
            emit('目标目录不存在，跳过拷贝:', args.dest)
            copied_all = False
            continue
        dst = os.path.join(args.dest, name)
        shutil.copy2(out, dst)
        same = os.path.getsize(dst) == size
        emit('COPIED', dst, same)
        copied_all = copied_all and same
    return 0 if copied_all else 1


if __name__ == '__main__':
    sys.exit(main())
