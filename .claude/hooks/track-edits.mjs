// PostToolUse(Edit|Write|MultiEdit|NotebookEdit): 이 세션이 고친 파일 경로만 적어 둔다.
// 검사는 Stop 훅(verify-changed.mjs)이 한다.
// git diff를 쓰지 않는 이유: 같은 폴더에서 다른 에이전트가 바꾼 파일이 섞일 수 있다.
import { readFileSync, appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const input = JSON.parse(readFileSync(0, "utf8"));
const file = input.tool_input?.file_path ?? input.tool_input?.notebook_path;
if (!file || !input.session_id) process.exit(0);
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const rel = path.relative(root, path.resolve(root, file)).split(path.sep).join("/");
if (rel.startsWith("..") || path.isAbsolute(rel)) process.exit(0);
mkdirSync(path.join(root, ".claude/state"), { recursive: true });
appendFileSync(path.join(root, `.claude/state/${input.session_id}.txt`), rel + "\n");
