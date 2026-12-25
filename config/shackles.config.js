/*
[INPUT]: 无运行时依赖；被 scripts/ 全部 checker 静态引用
[OUTPUT]: 导出 SHACKLES 冻结常量，提供阈值、扫描范围、生成文件豁免清单、标记、违规模式与基线路径
[POS]: config/ 唯一常量表，是所有硬门禁阈值、生成文件豁免清单与旧债基线位置的单一事实源
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
*/

const MAX_LINES = 800;
const L3_HEAD_SCAN_LINES = 12;

export const SHACKLES = Object.freeze({
  maxLines: MAX_LINES,
  l3HeadScanLines: L3_HEAD_SCAN_LINES,
  gateDirs: Object.freeze(['src', 'tests', 'assets', 'data', 'config', 'scripts']),
  sourceExtensions: Object.freeze(['.py', '.js', '.mjs']),
  generatedFiles: Object.freeze([]),
  ignoredDirs: Object.freeze([
    '.git', 'node_modules', '.next', 'out', '.github', '_inbox',
    'backups', '.workbuddy-ai', '__pycache__', 'venv', '.venv',
    '_cdp_profile', '_cdp_full', 'dist', 'HISTORY_HIGHWAY_3.0_视觉资产包_首批',
  ]),
  configFileNames: Object.freeze(['shackles.config.js']),
  protocolMarker: '[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md',
  l3Keys: Object.freeze(['[INPUT]:', '[OUTPUT]:', '[POS]:', '[PROTOCOL]:']),
  allowMagicNumbers: Object.freeze([0, 1]),
  bannedLogPattern: /\b(?:console\s*\.\s*(?:log|debug|info|warn|error|trace)\s*\(|print\s*\()/,
  bannedCallPattern: /\b(?:fetch|axios)\s*(?:\.\s*\w+\s*)?\(|\brequests\s*\.\s*(?:get|post|put|delete|patch|request|Session)\s*\(|\burllib\s*\.\s*request\s*\.\s*urlopen\s*\(/,
  l2GhostPattern: /(?:^|[^a-z0-9_-])(?:todo|fixme|deprecated|legacy|待删|已删|迁移计划)(?![a-z0-9_-])/i,
  baselineFile: 'config/code-smells.baseline.json',
});
