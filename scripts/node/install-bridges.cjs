#!/usr/bin/env node
/**
 * install-bridges.cjs — Unified 4-platform bridge installer for consumer postinstall.
 * Mirrors npx 0xray {opencode,grok,hermes,openclaw} install in one synchronous pass
 * plus Cursor project hooks (fifth wear — not a fifth chat TUI).
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const SUIT_BOARD = "https://bifrost.0xray.dev";
const SEAT_NAME = /^[a-z0-9-]{2,16}$/;
const { execFileSync } = require("child_process");
const {
  wantsCostume,
  isIsolatedHome,
  machineHome,
  processHome,
  resolveGrokPluginDests,
  wouldClobberMachineGrok,
  preflightCostumeDump,
} = require("../foundry/mint-suit.cjs");
const { wearVendoredRepertoire } = require("./wear-vendored-repertoire.cjs");
const {
  wireHermesBridge,
  wireOpencodeBridge,
  wireOpenClawBridge,
  deployPortableProjectMcpJson,
  mergeMcpMap,
  mergeNamedRecords,
  jsonDeepEqual,
  copyHermesFindProjectRootHelper,
  copyHermesHookRuntimes,
  installOpenClawHostWear,
  recordOpenClawProjectPlugin,
  maybeWriteOpenClawCliBackend,
  isEphemeralInstallRoot,
  machineBridgesOptedIn,
  noteMachineBridgesSkipped,
  enableMemoryRoutingIfResolves,
  pinLauncherPackageRoot,
  launcherPinRoot,
  writeProjectSuitMcp,
  trustGrokFolder,
} = require("./bridge-mcp-wiring.cjs");

const wearIo = { writes: 0, skips: 0 };

function resetWearIo() {
  wearIo.writes = 0;
  wearIo.skips = 0;
}

function readWearIo() {
  return { writes: wearIo.writes, skips: wearIo.skips };
}

function sameFileBytes(filePath, body) {
  let current;
  try {
    current = fs.readFileSync(filePath);
  } catch {
    return false;
  }
  const next = Buffer.isBuffer(body) ? body : Buffer.from(body);
  return current.length === next.length && current.equals(next);
}

function writeFileIfChanged(filePath, body) {
  if (sameFileBytes(filePath, body)) {
    wearIo.skips += 1;
    return false;
  }
  fs.writeFileSync(filePath, body);
  wearIo.writes += 1;
  return true;
}

function fileMode(filePath) {
  try {
    return fs.statSync(filePath).mode & 0o777;
  } catch {
    return null;
  }
}

/** Node copyFileSync/cpSync still copy mode when the bytes already match. */
function adoptSourceMode(src, dest) {
  const srcMode = fileMode(src);
  const destMode = fileMode(dest);
  if (srcMode === null || destMode === null || srcMode === destMode) return false;
  fs.chmodSync(dest, srcMode);
  wearIo.writes += 1;
  return true;
}

function copyFileIfChanged(src, dest) {
  let srcBytes;
  try {
    srcBytes = fs.readFileSync(src);
  } catch {
    fs.copyFileSync(src, dest);
    wearIo.writes += 1;
    return true;
  }
  if (sameFileBytes(dest, srcBytes)) {
    if (adoptSourceMode(src, dest)) return true;
    wearIo.skips += 1;
    return false;
  }
  fs.copyFileSync(src, dest);
  wearIo.writes += 1;
  return true;
}

/** cpSync without rewriting files whose bytes already match. Extra dest files stay. */
function copyEntryIfChanged(src, dest) {
  const srcStat = fs.lstatSync(src);
  if (srcStat.isDirectory()) {
    if (fs.existsSync(dest) && !fs.lstatSync(dest).isDirectory()) {
      fs.rmSync(dest, { recursive: true, force: true });
    }
    fs.mkdirSync(dest, { recursive: true });
    for (const name of fs.readdirSync(src)) {
      copyEntryIfChanged(path.join(src, name), path.join(dest, name));
    }
    return;
  }
  if (!srcStat.isFile()) {
    fs.cpSync(src, dest, { force: true });
    wearIo.writes += 1;
    return;
  }
  copyFileIfChanged(src, dest);
}

function chmodIfNeeded(filePath, mode) {
  try {
    if ((fs.statSync(filePath).mode & 0o777) === mode) {
      wearIo.skips += 1;
      return false;
    }
    fs.chmodSync(filePath, mode);
    wearIo.writes += 1;
    return true;
  } catch {
    return false;
  }
}

const SKIP_DIRS = new Set(["node_modules", "logs"]);
const MERGE_FILES = new Set(["enforcer-config.json"]);
const KEEP_IF_EXISTS = new Set([".yml", ".yaml", ".md"]);

function isInstallPrefixTarget(dir) {
  const n = path.resolve(dir);
  const norm = n.replace(/\\/g, "/");
  if (norm.includes("/_npx/") || norm.endsWith("/_npx")) return true;
  if (!fs.existsSync(path.join(n, "package.json"))) return true;
  return false;
}

function resolveConsumerTargetDir(packageRoot, fallbackDir) {
  const resolved = path.resolve(packageRoot);
  const fallback = path.resolve(
    fallbackDir || process.env.INIT_CWD || process.env.PWD || process.cwd(),
  );
  const inNodeModules =
    resolved.includes(`${path.sep}node_modules${path.sep}`) ||
    resolved.endsWith(`${path.sep}node_modules`);

  let candidate;
  if (!inNodeModules) {
    candidate = fallback;
  } else {
    let current = resolved;
    while (path.basename(current) !== "node_modules") {
      const parent = path.dirname(current);
      if (parent === current) {
        candidate = fallback;
        break;
      }
      current = parent;
    }
    if (!candidate) candidate = path.dirname(current);
  }

  if (isInstallPrefixTarget(candidate)) {
    if (!isInstallPrefixTarget(fallback)) return fallback;
    return resolved;
  }
  return candidate;
}

function isConsumerInstall(packageRoot, targetDir) {
  return path.resolve(packageRoot) !== path.resolve(targetDir);
}

function deepMerge(src, dest) {
  if (typeof src !== "object" || src === null) return dest !== undefined ? dest : src;
  if (Array.isArray(src)) return Array.isArray(dest) ? dest : src;
  const result = {};
  for (const key of Object.keys(src)) {
    result[key] = dest && typeof dest[key] !== "undefined" ? deepMerge(src[key], dest[key]) : src[key];
  }
  if (dest && typeof dest === "object") {
    for (const key of Object.keys(dest)) {
      if (!(key in src)) result[key] = dest[key];
    }
  }
  return result;
}

function syncBuiltinSkills(targetSkillsDir, packageRoot, allow) {
  const candidateDirs = [
    path.join(packageRoot, "dist", "skills"),
    path.join(packageRoot, "src", "skills"),
  ];
  const sourceDir = candidateDirs.find((p) => fs.existsSync(p));
  if (!sourceDir) return 0;

  let copied = 0;
  try {
    if (!fs.existsSync(targetSkillsDir)) fs.mkdirSync(targetSkillsDir, { recursive: true });
    for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
      let linkedDir = false;
      if (entry.isSymbolicLink()) {
        try {
          linkedDir = fs.statSync(path.join(sourceDir, entry.name)).isDirectory();
        } catch {
          linkedDir = false;
        }
      }
      if (!entry.isDirectory() && !linkedDir) continue;
      if (allow && !allow.has(entry.name)) continue;
      const skillMd = path.join(sourceDir, entry.name, "SKILL.md");
      if (!fs.existsSync(skillMd)) continue;
      const destMd = path.join(targetSkillsDir, entry.name, "SKILL.md");
      const destDir = path.dirname(destMd);
      if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
      if (fs.existsSync(destMd) && fs.statSync(skillMd).mtime <= fs.statSync(destMd).mtime) {
        wearIo.skips += 1;
        continue;
      }
      if (copyFileIfChanged(skillMd, destMd)) copied++;
    }
  } catch {
    // best-effort
  }
  return copied;
}

function plantIncludesMill(targetDir, packageRoot) {
  const { loadFactoryPlantKinds } = require("../foundry/mint-suit.cjs");
  return loadFactoryPlantKinds(targetDir, packageRoot).includes("mill");
}

function listCatalogSkillNames(packageRoot) {
  const dirs = [path.join(packageRoot, "dist", "skills"), path.join(packageRoot, "src", "skills")];
  const sourceDir = dirs.find((dir) => fs.existsSync(dir));
  if (!sourceDir) return [];
  const names = [];
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
    if (fs.existsSync(path.join(sourceDir, entry.name, "SKILL.md"))) names.push(entry.name);
  }
  return names;
}

/** A non-mill seat must not keep the catalog that arrived inside the Grok plugin tree. */
function stripCatalogSkills(skillsDir, packageRoot) {
  if (!skillsDir || !fs.existsSync(skillsDir)) return 0;
  let removed = 0;
  for (const name of listCatalogSkillNames(packageRoot)) {
    const dest = path.join(skillsDir, name);
    if (!fs.existsSync(dest)) continue;
    fs.rmSync(dest, { recursive: true, force: true });
    removed += 1;
  }
  return removed;
}

function dropPluginSkillFiles(files) {
  const next = new Map();
  for (const [rel, value] of files) {
    if (rel === "skills" || rel.startsWith("skills/")) continue;
    next.set(rel, value);
  }
  return next;
}

function copyRoleAgentFiles(packageRoot, opencodeDest, allow) {
  const dirs = [
    path.join(packageRoot, "src", "opencode", "agents"),
    path.join(packageRoot, ".opencode", "agents"),
  ].filter((dir) => fs.existsSync(dir));
  const destDir = path.join(opencodeDest, "agents");
  for (const dir of dirs) {
    let names;
    try {
      names = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      if (!name.endsWith(".yml") && !name.endsWith(".yaml")) continue;
      if (allow && !allow.has(name)) continue;
      const src = path.join(dir, name);
      let st;
      try {
        st = fs.statSync(src);
      } catch {
        continue;
      }
      if (!st.isFile()) continue;
      const dest = path.join(destDir, name);
      if (fs.existsSync(dest)) continue;
      fs.mkdirSync(destDir, { recursive: true });
      fs.copyFileSync(src, dest);
    }
  }
}

function listedNames(value) {
  const names = [];
  if (!value || typeof value !== "object") return names;
  if (Array.isArray(value.skills)) names.push(...value.skills);
  return names;
}

function inventorySkillAllow(targetDir) {
  const file = path.join(targetDir, ".xray", "foundry-inventory.json");
  if (!fs.existsSync(file)) return null;
  try {
    const inventory = JSON.parse(fs.readFileSync(file, "utf8"));
    const names = [
      ...listedNames(inventory.millPlant),
      ...listedNames(inventory.soundPlant),
      ...listedNames(inventory.blipPlant),
      ...listedNames(inventory),
    ];
    if (!names.length) return null;
    return new Set(names);
  } catch {
    return null;
  }
}

function syncCostumeSkills(targetSkillsDir, packageRoot, targetDir) {
  // A blip or sound seat keeps its plant. A mill suit wears the catalog on
  // every wear, so an inventory written by the first wear cannot shrink it.
  if (targetDir && !plantIncludesMill(targetDir, packageRoot)) return 0;
  return syncBuiltinSkills(targetSkillsDir, packageRoot, null);
}

function copyTree(src, dest, relPath = "") {
  if (!fs.existsSync(src)) return;
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    const rel = path.join(relPath, entry.name);
    if (entry.isDirectory()) {
      copyTree(srcPath, destPath, rel);
    } else if (MERGE_FILES.has(rel)) {
      try {
        const srcData = JSON.parse(fs.readFileSync(srcPath, "utf8"));
        if (fs.existsSync(destPath)) {
          const destData = JSON.parse(fs.readFileSync(destPath, "utf8"));
          writeFileIfChanged(destPath, JSON.stringify(deepMerge(srcData, destData), null, 2));
        } else {
          copyFileIfChanged(srcPath, destPath);
        }
      } catch {
        copyFileIfChanged(srcPath, destPath);
      }
    } else if (KEEP_IF_EXISTS.has(path.extname(srcPath)) && fs.existsSync(destPath)) {
      continue;
    } else {
      copyFileIfChanged(srcPath, destPath);
    }
  }
}

function copyPluginDir(src, dest) {
  if (!fs.existsSync(src)) return false;
  try {
    if (fs.existsSync(dest)) {
      fs.rmSync(dest, { recursive: true, force: true });
    }
    fs.cpSync(src, dest, { recursive: true, force: true });
    wearIo.writes += 1;
    return true;
  } catch (e) {
    try {
      fs.rmSync(dest, { recursive: true, force: true });
      fs.cpSync(src, dest, { recursive: true, force: true });
      wearIo.writes += 1;
      return true;
    } catch {
      throw e;
    }
  }
}

function writePluginMcpJson(pluginDir, targetDir, log, label) {
  if (!fs.existsSync(pluginDir)) return;
  const dest = path.join(pluginDir, ".mcp.json");
  writeFileIfChanged(dest, pluginMcpBody(targetDir));
  log(label, "plugin .mcp.json patched for consumer", "info");
}

function deployProjectMcpJson(targetDir, log) {
  if (!deployPortableProjectMcpJson(targetDir)) return;
  log("mcp-config", "project .mcp.json deployed (7 xray servers, portable)", "info");
}

function mergeOpencodeJson(targetDir, packageRoot, log) {
  const rootOpencode = path.join(packageRoot, "opencode.json");
  const userOpencode = path.join(targetDir, "opencode.json");
  if (!fs.existsSync(rootOpencode)) return;

  try {
    const srcData = JSON.parse(fs.readFileSync(rootOpencode, "utf8"));
    if (fs.existsSync(userOpencode)) {
      const destData = JSON.parse(fs.readFileSync(userOpencode, "utf8"));
      const merged = { ...destData };
      if (srcData.agent || destData.agent) {
        merged.agent = mergeNamedRecords(srcData.agent, destData.agent);
      }
      if (srcData.mcp || destData.mcp) {
        merged.mcp = mergeMcpMap(srcData.mcp, destData.mcp, targetDir);
      }
      if (srcData.compaction || destData.compaction) {
        merged.compaction =
          srcData.compaction && destData.compaction
            ? { ...srcData.compaction, ...destData.compaction }
            : destData.compaction || srcData.compaction;
      }
      if (!jsonDeepEqual(merged, destData)) {
        fs.writeFileSync(userOpencode, JSON.stringify(merged, null, 2) + "\n");
      }
    } else {
      fs.copyFileSync(rootOpencode, userOpencode);
    }
    log("opencode-bridge", "opencode.json merged", "info");
  } catch (e) {
    log("opencode-bridge", "opencode.json merge failed", "warn", { error: e.message });
  }
}

function settlePackageRoot(packageRoot, targetDir) {
  const resolved = path.resolve(packageRoot || ".");
  if (!targetDir || !isEphemeralInstallRoot(resolved) || isEphemeralInstallRoot(path.resolve(targetDir))) {
    return resolved;
  }
  const dest = path.join(machineHome(), ".grok", "wears", "0xray");
  if (resolved === dest) return dest;
  // Copy beside the live wear. A hook pointed at dest keeps loading until the swap.
  const staging = `${dest}.next`;
  const backup = `${dest}.prev`;
  fs.rmSync(staging, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(resolved, staging, {
    recursive: true,
    filter(src) {
      const rel = path.relative(resolved, src);
      if (!rel) return true;
      const top = rel.split(path.sep)[0];
      return top !== "node_modules" && top !== ".git";
    },
  });
  fs.rmSync(backup, { recursive: true, force: true });
  if (fs.existsSync(dest)) fs.renameSync(dest, backup);
  fs.renameSync(staging, dest);
  fs.rmSync(backup, { recursive: true, force: true });
  return dest;
}

function grokHookShellCommand(packageRoot, scriptName, extraArgs) {
  const script = path.join(packageRoot, "scripts", "mjs", "run-grok-hook.mjs");
  const extra = extraArgs ? ` ${extraArgs}` : "";
  // JSON.stringify quotes so spaces/$ in install paths still exec (Grok fail-opens on crash).
  return `XRAY_AI_PATH=${JSON.stringify(packageRoot)} node ${JSON.stringify(script)} ${scriptName}${extra}`;
}

function soleSeatKey(dir) {
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return "";
  }
  const seats = names
    .filter((name) => name.endsWith(".key"))
    .map((name) => name.slice(0, -4))
    .filter((seat) => SEAT_NAME.test(seat));
  return seats.length === 1 ? seats[0] : "";
}

function suitHookEnv(env, home, kept) {
  const next = { ...(env || {}) };
  const prior = kept && typeof kept === "object" ? kept : {};
  if (!next.LIVE_URL) next.LIVE_URL = prior.LIVE_URL || SUIT_BOARD;
  if (!next.SEAT_KEYS_DIR) next.SEAT_KEYS_DIR = prior.SEAT_KEYS_DIR || path.join(home, ".burst", "seat-keys");
  if (!next.XRAY_SEAT) {
    if (prior.XRAY_SEAT) next.XRAY_SEAT = prior.XRAY_SEAT;
    else {
      const seat = soleSeatKey(next.SEAT_KEYS_DIR);
      if (seat) next.XRAY_SEAT = seat;
    }
  }
  return next;
}

function patchGrokHookEntry(hook, packageRoot, targetDir, scriptName, extraArgs, opts) {
  if (!hook) return;
  hook.type = "command";
  hook.command = grokHookShellCommand(packageRoot, scriptName, extraArgs);
  hook.timeout = 30;
  delete hook.args;
  const home = (opts && opts.home) || os.homedir();
  hook.env = suitHookEnv(
    {
      ...(hook.env || {}),
      XRAY_ROOT: targetDir,
      XRAY_AI_PATH: packageRoot,
    },
    home,
    opts && opts.keptHookEnv,
  );
}

function ensureGrokHookEvent(hooks, eventName) {
  if (!hooks.hooks) hooks.hooks = {};
  if (!Array.isArray(hooks.hooks[eventName]) || !hooks.hooks[eventName][0]) {
    hooks.hooks[eventName] = [{ hooks: [{}] }];
  }
  if (!Array.isArray(hooks.hooks[eventName][0].hooks) || !hooks.hooks[eventName][0].hooks[0]) {
    hooks.hooks[eventName][0].hooks = [{}];
  }
}

function patchGrokHooks(pluginDir, packageRoot, targetDir, log, label, opts) {
  packageRoot = settlePackageRoot(packageRoot, targetDir);
  const hooksDir = path.join(pluginDir, "hooks");
  const hooksPath = path.join(hooksDir, "hooks.json");
  const hookScript = path.join(packageRoot, "scripts", "mjs", "run-grok-hook.mjs");
  if (!fs.existsSync(hooksPath)) {
    if (!fs.existsSync(hooksDir)) fs.mkdirSync(hooksDir, { recursive: true });
    if (!fs.existsSync(hooksPath)) return;
  }

  try {
    const hooks = JSON.parse(fs.readFileSync(hooksPath, "utf8"));
    if (!fs.existsSync(hookScript)) return;
    writeFileIfChanged(hooksPath, patchedGrokHooksBody(hooks, packageRoot, targetDir, opts));
    writeGrokDiscoveredHooks(targetDir, hooksPath, log, label);
    log(label, "hooks.json patched → Grok command-string enforcement gate", "info");
  } catch (e) {
    log(label, "hooks.json patch failed", "warn", { error: e.message });
  }
}

/** Grok TUI loads `<project>/.grok/hooks/*.json`, not `plugins/0xray/hooks`. */
function writeGrokDiscoveredHooks(targetDir, hooksPath, log, label) {
  if (!targetDir || !fs.existsSync(hooksPath)) return;
  try {
    const destDir = path.join(targetDir, ".grok", "hooks");
    fs.mkdirSync(destDir, { recursive: true });
    const dest = path.join(destDir, "0xray.json");
    copyFileIfChanged(hooksPath, dest);
    log(label, "Grok discovered hooks → .grok/hooks/0xray.json", "info", { dest });
  } catch (e) {
    log(label, "Grok discovered hooks copy failed", "warn", { error: e.message });
  }
}

function copyOpencodePlugin(packageRoot, opencodeDest, log) {
  const pluginSource = path.join(packageRoot, "dist", "plugin", "xray-codex-injection.js");
  const pluginDest = path.join(opencodeDest, "plugin", "xray-codex-injection.js");
  if (!fs.existsSync(pluginSource)) return;
  const pluginDestDir = path.dirname(pluginDest);
  if (!fs.existsSync(pluginDestDir)) fs.mkdirSync(pluginDestDir, { recursive: true });
  const scopePkg = path.join(opencodeDest, "package.json");
  if (!fs.existsSync(scopePkg)) {
    writeFileIfChanged(scopePkg, `${JSON.stringify({ type: "module" })}\n`);
  }
  const shim = `export { default } from ${JSON.stringify(pluginSource)};\n`;
  writeFileIfChanged(pluginDest, shim);
  log("opencode-bridge", "plugin shim written", "info");
}

function installOpencodeBridge(targetDir, packageRoot, log) {
  const opencodeSource = path.join(packageRoot, ".opencode");
  const opencodeDest = path.join(targetDir, ".opencode");
  const costume = wantsCostume(targetDir);
  const millSuit = plantIncludesMill(targetDir, packageRoot);
  if (costume) {
    if (!fs.existsSync(opencodeSource)) {
      log("opencode-bridge", "skipped", "warn", { reason: ".opencode source missing" });
      return;
    }
    if (!fs.existsSync(opencodeDest)) {
      copyTree(opencodeSource, opencodeDest);
      log("opencode-bridge", "copied .opencode tree", "info");
    } else {
      log("opencode-bridge", ".opencode exists — merging skills/plugin only", "info");
    }
  } else {
    fs.mkdirSync(opencodeDest, { recursive: true });
    if (millSuit) {
      copyRoleAgentFiles(packageRoot, opencodeDest, null);
      log("opencode-bridge", "mill suit — role files, not the costume tree", "info");
    } else {
      log("opencode-bridge", "plant seat — plugin only", "info");
    }
  }
  copyOpencodePlugin(packageRoot, opencodeDest, log);
  const copied = syncCostumeSkills(path.join(opencodeDest, "skills"), packageRoot, targetDir);
  if (copied > 0) log("opencode-bridge", `skills synced (${copied})`, "info", { path: ".opencode/skills/" });

  try {
    const count = wireOpencodeBridge(targetDir);
    log("opencode-bridge", `opencode.json mcp wired (${count} servers)`, "info");
  } catch (e) {
    log("opencode-bridge", "opencode.json mcp wire failed", "warn", { error: e.message });
  }
}

function findGrokPluginSource(packageRoot) {
  const candidates = [
    path.join(packageRoot, "src", "integrations", "grok", "plugin", "0xray"),
    path.join(packageRoot, ".grok", "plugins", "0xray"),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function registerGrokMcpServers(targetDir, log, env) {
  const tomlPath = writeProjectSuitMcp(targetDir);
  log("grok-bridge", "project mcp config written", "info", { path: tomlPath });
  const trustPath = trustGrokFolder(targetDir, env || process.env);
  log("grok-bridge", "folder trusted", "info", { path: trustPath });
  process.stdout.write(`grok-trust: wrote ${trustPath}\n`);
}


function pluginMcpBody(targetDir) {
  const { buildPluginMcpJson } = require("./bridge-mcp-wiring.cjs");
  return JSON.stringify(buildPluginMcpJson(targetDir), null, 2) + "\n";
}

function patchedGrokHooksBody(hooks, packageRoot, targetDir, opts) {
  patchGrokHookEntry(hooks.hooks?.PreToolUse?.[0]?.hooks?.[0], packageRoot, targetDir, "pre-tool-use.js", "", opts);
  patchGrokHookEntry(hooks.hooks?.SessionStart?.[0]?.hooks?.[0], packageRoot, targetDir, "session-start.js", "", opts);
  patchGrokHookEntry(
    hooks.hooks?.UserPromptSubmit?.[0]?.hooks?.[0],
    packageRoot,
    targetDir,
    "session-start.js",
    "--hook-event=user_prompt_submit",
    opts,
  );
  patchGrokHookEntry(hooks.hooks?.PostToolUse?.[0]?.hooks?.[0], packageRoot, targetDir, "post-tool-use.js", "", opts);
  ensureGrokHookEvent(hooks, "PreCompact");
  ensureGrokHookEvent(hooks, "PostCompact");
  ensureGrokHookEvent(hooks, "Stop");
  patchGrokHookEntry(
    hooks.hooks?.PreCompact?.[0]?.hooks?.[0],
    packageRoot,
    targetDir,
    "session-start.js",
    "--hook-event=pre_compact",
    opts,
  );
  patchGrokHookEntry(
    hooks.hooks?.PostCompact?.[0]?.hooks?.[0],
    packageRoot,
    targetDir,
    "session-start.js",
    "--hook-event=post_compact",
    opts,
  );
  patchGrokHookEntry(
    hooks.hooks?.Stop?.[0]?.hooks?.[0],
    packageRoot,
    targetDir,
    "session-start.js",
    "--hook-event=stop",
    opts,
  );
  return JSON.stringify(hooks, null, 2) + "\n";
}

function listTreeFiles(root) {
  if (!fs.existsSync(root)) return null;
  const files = new Map();
  const stack = [""];
  while (stack.length) {
    const rel = stack.pop();
    const abs = rel ? path.join(root, rel) : root;
    let entries;
    try {
      entries = fs.readdirSync(abs, { withFileTypes: true });
    } catch {
      return null;
    }
    for (const entry of entries) {
      const next = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) stack.push(next);
      else if (entry.isFile()) files.set(next, path.join(abs, entry.name));
      else return null;
    }
  }
  return files;
}

/** Catalog SKILL.md files syncBuiltinSkills copies onto a mill plugin. */
function catalogSkillBodies(packageRoot) {
  const bodies = new Map();
  const dirs = [path.join(packageRoot, "dist", "skills"), path.join(packageRoot, "src", "skills")];
  const sourceDir = dirs.find((dir) => fs.existsSync(dir));
  if (!sourceDir) return bodies;
  let names;
  try {
    names = fs.readdirSync(sourceDir, { withFileTypes: true });
  } catch {
    return bodies;
  }
  for (const entry of names) {
    let linkedDir = false;
    if (entry.isSymbolicLink()) {
      try {
        linkedDir = fs.statSync(path.join(sourceDir, entry.name)).isDirectory();
      } catch {
        linkedDir = false;
      }
    }
    if (!entry.isDirectory() && !linkedDir) continue;
    const skillMd = path.join(sourceDir, entry.name, "SKILL.md");
    if (!fs.existsSync(skillMd)) continue;
    bodies.set(`skills/${entry.name}/SKILL.md`, fs.readFileSync(skillMd));
  }
  return bodies;
}

/** Dest already holds the post-patch plugin, so a repeat wear must not rm+cp it. */
function grokPluginSettled(sourceDir, dest, packageRoot, targetDir) {
  const sourceFiles = listTreeFiles(sourceDir);
  const destFiles = listTreeFiles(dest);
  if (!sourceFiles || !destFiles) return false;
  const desired = new Map();
  for (const [rel, abs] of sourceFiles) desired.set(rel, fs.readFileSync(abs));
  desired.set(".mcp.json", Buffer.from(pluginMcpBody(targetDir)));
  const hookScript = path.join(packageRoot, "scripts", "mjs", "run-grok-hook.mjs");
  if (desired.has("hooks/hooks.json") && fs.existsSync(hookScript)) {
    try {
      const hooks = JSON.parse(desired.get("hooks/hooks.json").toString("utf8"));
      desired.set("hooks/hooks.json", Buffer.from(patchedGrokHooksBody(hooks, packageRoot, targetDir)));
    } catch {
      return false;
    }
  }
  const ignoreCatalog = !plantIncludesMill(targetDir, packageRoot);
  if (!ignoreCatalog) {
    for (const [rel, body] of catalogSkillBodies(packageRoot)) desired.set(rel, body);
  }
  const wanted = ignoreCatalog ? dropPluginSkillFiles(desired) : desired;
  const have = ignoreCatalog ? dropPluginSkillFiles(destFiles) : destFiles;
  if (wanted.size !== have.size) return false;
  for (const [rel, body] of wanted) {
    const abs = have.get(rel);
    if (!abs || !sameFileBytes(abs, body)) return false;
  }
  for (const [rel, abs] of sourceFiles) {
    if (ignoreCatalog && (rel === "skills" || rel.startsWith("skills/"))) continue;
    const destAbs = destFiles.get(rel);
    if (destAbs) adoptSourceMode(abs, destAbs);
  }
  return true;
}

/** Absolute paths under a temp checkout. Longest match wins so a script path is retargeted before its root. */
function retargetEphemeralText(text, durableRoot) {
  if (typeof text !== "string" || !isEphemeralInstallRoot(text)) return text;
  const re = /(?:\/private\/var\/folders\/|\/var\/folders\/|\/private\/tmp\/|\/tmp\/|\/Temp\/)[^\s"']*/g;
  const tokens = [...new Set(text.match(re) || [])].sort((a, b) => b.length - a.length);
  let out = text;
  for (const token of tokens) {
    const scriptsAt = token.indexOf("/scripts/");
    if (scriptsAt > 0) {
      const repl = path.join(durableRoot, token.slice(scriptsAt + 1));
      if (fs.existsSync(repl)) out = out.split(token).join(repl);
      continue;
    }
    const hookAt = token.indexOf("/dist/integrations/");
    const srcAt = hookAt < 0 ? token.indexOf("/src/integrations/") : -1;
    const relAt = hookAt >= 0 ? hookAt : srcAt;
    if (relAt > 0) {
      const repl = path.join(durableRoot, token.slice(relAt + 1));
      if (!fs.existsSync(token) && fs.existsSync(repl)) out = out.split(token).join(repl);
      continue;
    }
    const runner = path.join(durableRoot, "scripts", "mjs", "run-grok-hook.mjs");
    if (
      !fs.existsSync(token) &&
      fs.existsSync(runner) &&
      (out.includes("run-grok-hook") || out.includes("mcp-launch.cjs"))
    ) {
      out = out.split(token).join(durableRoot);
    }
  }
  return out;
}

function scrubEphemeralPins(node, durableRoot) {
  if (Array.isArray(node)) return node.map((item) => scrubEphemeralPins(item, durableRoot));
  if (!node || typeof node !== "object") {
    return typeof node === "string" ? retargetEphemeralText(node, durableRoot) : node;
  }
  const out = {};
  for (const [key, value] of Object.entries(node)) {
    if ((key === "env" || key === "environment") && value && typeof value === "object" && !Array.isArray(value)) {
      const env = {};
      for (const [envKey, envValue] of Object.entries(value)) {
        if (typeof envValue === "string" && isEphemeralInstallRoot(envValue)) {
          if (envKey === "XRAY_AI_PATH") env[envKey] = durableRoot;
          continue;
        }
        env[envKey] = scrubEphemeralPins(envValue, durableRoot);
      }
      out[key] = env;
      continue;
    }
    out[key] = scrubEphemeralPins(value, durableRoot);
  }
  return out;
}

/**
 * Shared HOME does not wear the machine plugin, but Grok still loads a stale
 * `~/.grok/plugins/0xray`. Drop temp XRAY_ROOT pins and retarget dead launch
 * paths onto the durable wear. A real project root on that plugin is left alone.
 */
function scrubEphemeralMachineGrokPins(machine, durablePackageRoot) {
  if (!machine || !durablePackageRoot) return 0;
  const runner = path.join(durablePackageRoot, "scripts", "mjs", "run-grok-hook.mjs");
  if (!fs.existsSync(runner)) return 0;
  const plugin = path.join(machine, ".grok", "plugins", "0xray");
  const files = [path.join(plugin, "hooks", "hooks.json"), path.join(plugin, ".mcp.json")];
  let changed = 0;
  for (const file of files) {
    if (!fs.existsSync(file)) continue;
    let data;
    try {
      data = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      continue;
    }
    const next = scrubEphemeralPins(data, durablePackageRoot);
    if (JSON.stringify(data) === JSON.stringify(next)) continue;
    writeFileIfChanged(file, `${JSON.stringify(next, null, 2)}\n`);
    changed += 1;
  }
  return changed;
}

const GROK_HOOK_RUNNER_TAIL = "/scripts/mjs/run-grok-hook.mjs";

function grokHookRunnerFromCommand(command) {
  const text = String(command || "");
  const quoted = text.match(/"([^"]*\/scripts\/mjs\/run-grok-hook\.mjs)"/);
  if (quoted) return quoted[1];
  const bare = text.match(/(?:^|[\s=])(\/[^"'\s]*\/scripts\/mjs\/run-grok-hook\.mjs)(?=$|[\s"])/);
  return bare ? bare[1] : "";
}

function packageRootFromGrokRunner(runner) {
  const norm = String(runner || "").replace(/\\/g, "/");
  if (!norm.endsWith(GROK_HOOK_RUNNER_TAIL)) return "";
  return runner.slice(0, runner.length - GROK_HOOK_RUNNER_TAIL.length);
}

function replaceEnvAssign(command, key, from, to) {
  let next = command;
  const pairs = [
    [`${key}=${JSON.stringify(from)}`, `${key}=${JSON.stringify(to)}`],
    [`${key}=${from}`, `${key}=${to}`],
  ];
  for (const [oldValue, newValue] of pairs) {
    if (oldValue !== newValue && next.includes(oldValue)) next = next.split(oldValue).join(newValue);
  }
  return next;
}

/** Point a Grok hook command at durableRoot when its runner is missing or foreign. */
function retargetGrokHookCommand(command, durableRoot) {
  const runner = grokHookRunnerFromCommand(command);
  if (!runner) return command;
  const pinned = packageRootFromGrokRunner(runner);
  const durableRunner = path.join(durableRoot, "scripts", "mjs", "run-grok-hook.mjs");
  if (!fs.existsSync(durableRunner)) return command;
  const same = Boolean(pinned) && path.resolve(pinned) === path.resolve(durableRoot);
  if (same && fs.existsSync(runner)) return command;
  let next = command.split(runner).join(durableRunner);
  if (pinned) next = replaceEnvAssign(next, "XRAY_AI_PATH", pinned, durableRoot);
  return next;
}

function unexpandedHookScript(arg) {
  const text = String(arg || "").replace(/\\/g, "/");
  if (!text.includes("${XRAY_AI_PATH")) return "";
  const base = text.split("/").pop() || "";
  return base.endsWith(".js") ? base : "";
}

/** Grok does not expand args. A node-plus-args hook with ${XRAY_AI_PATH} becomes the shell command. */
function retargetNodeArgsHook(node, durableRoot) {
  if (node.command !== "node" || !Array.isArray(node.args)) return false;
  const script = node.args.find((arg) => typeof arg === "string" && unexpandedHookScript(arg));
  if (!script) return false;
  const durableRunner = path.join(durableRoot, "scripts", "mjs", "run-grok-hook.mjs");
  if (!fs.existsSync(durableRunner)) return false;
  const extra = node.args
    .filter((arg) => arg !== script && typeof arg === "string" && arg.trim())
    .join(" ");
  node.command = grokHookShellCommand(durableRoot, unexpandedHookScript(script), extra);
  delete node.args;
  return true;
}

function retargetHookNode(node, durableRoot) {
  if (Array.isArray(node)) {
    let changed = false;
    for (const item of node) {
      if (retargetHookNode(item, durableRoot)) changed = true;
    }
    return changed;
  }
  if (!node || typeof node !== "object") return false;
  let changed = false;
  if (retargetNodeArgsHook(node, durableRoot)) changed = true;
  if (typeof node.command === "string" && node.command.includes("run-grok-hook.mjs")) {
    const next = retargetGrokHookCommand(node.command, durableRoot);
    if (next !== node.command) {
      node.command = next;
      changed = true;
    }
    if (node.env && typeof node.env.XRAY_AI_PATH === "string") {
      const pinned = node.env.XRAY_AI_PATH;
      const same = path.resolve(pinned) === path.resolve(durableRoot);
      const runner = path.join(pinned, "scripts", "mjs", "run-grok-hook.mjs");
      if (!same || !fs.existsSync(runner)) {
        node.env.XRAY_AI_PATH = durableRoot;
        changed = true;
      }
    }
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === "env" || !value || typeof value !== "object") continue;
    if (retargetHookNode(value, durableRoot)) changed = true;
  }
  return changed;
}

function retargetGrokConfigToml(text, durableRoot) {
  let changed = false;
  const lines = String(text || "").split("\n").map((line) => {
    const match = /^(\s*command\s*=\s*)"(.*)"(\s*)$/.exec(line);
    if (!match || !match[2].includes("run-grok-hook.mjs")) return line;
    const decoded = match[2].replace(/\\"/g, '"').replace(/\\\\/g, "\\");
    const next = retargetGrokHookCommand(decoded, durableRoot);
    if (next === decoded) return line;
    changed = true;
    return `${match[1]}${JSON.stringify(next)}${match[3]}`;
  });
  return { text: lines.join("\n"), changed };
}

/**
 * Home Grok still runs ~/.grok/config.toml, ~/.grok/hooks, and the machine
 * plugin hooks.json. A deleted worktree is not an ephemeral pin, so the temp
 * scrub leaves it. Move those commands onto the package being worn.
 */
function retargetHomeGrokHooks(machine, durablePackageRoot) {
  if (!machine || !durablePackageRoot) return 0;
  const runner = path.join(durablePackageRoot, "scripts", "mjs", "run-grok-hook.mjs");
  if (!fs.existsSync(runner)) return 0;
  let changed = 0;
  const tomlPath = path.join(machine, ".grok", "config.toml");
  if (fs.existsSync(tomlPath)) {
    let raw = "";
    try {
      raw = fs.readFileSync(tomlPath, "utf8");
    } catch {
      raw = "";
    }
    const next = retargetGrokConfigToml(raw, durablePackageRoot);
    if (next.changed) {
      const body = next.text.endsWith("\n") ? next.text : `${next.text}\n`;
      writeFileIfChanged(tomlPath, body);
      changed += 1;
    }
  }
  const jsonFiles = [];
  const hooksDir = path.join(machine, ".grok", "hooks");
  if (fs.existsSync(hooksDir)) {
    let names = [];
    try {
      names = fs.readdirSync(hooksDir);
    } catch {
      names = [];
    }
    for (const name of names) {
      if (name.endsWith(".json")) jsonFiles.push(path.join(hooksDir, name));
    }
  }
  jsonFiles.push(path.join(machine, ".grok", "plugins", "0xray", "hooks", "hooks.json"));
  for (const file of jsonFiles) {
    if (!fs.existsSync(file)) continue;
    let data;
    try {
      data = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      continue;
    }
    if (!retargetHookNode(data, durablePackageRoot)) continue;
    writeFileIfChanged(file, `${JSON.stringify(data, null, 2)}\n`);
    changed += 1;
  }
  return changed;
}

function keptGrokHookEnv(hooks) {
  const kept = {};
  const visit = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    const env = node.env;
    if (env && typeof env === "object" && !Array.isArray(env)) {
      if (!kept.LIVE_URL && typeof env.LIVE_URL === "string" && env.LIVE_URL) kept.LIVE_URL = env.LIVE_URL;
      if (!kept.XRAY_SEAT && typeof env.XRAY_SEAT === "string" && env.XRAY_SEAT) kept.XRAY_SEAT = env.XRAY_SEAT;
      if (!kept.SEAT_KEYS_DIR && typeof env.SEAT_KEYS_DIR === "string" && env.SEAT_KEYS_DIR) {
        kept.SEAT_KEYS_DIR = env.SEAT_KEYS_DIR;
      }
    }
    for (const value of Object.values(node)) {
      if (value && typeof value === "object") visit(value);
    }
  };
  visit(hooks);
  return kept;
}

/** Refresh an existing discovered hook file from the package template. Keep LIVE_URL, XRAY_SEAT, and SEAT_KEYS_DIR. Do not create the file. */
function refreshKeptMachineGrokHooks(targetDir, packageRoot, log) {
  const discovered = path.join(targetDir, ".grok", "hooks", "0xray.json");
  if (!fs.existsSync(discovered)) return false;
  const sourceDir = findGrokPluginSource(packageRoot);
  if (!sourceDir) return false;
  const templatePath = path.join(sourceDir, "hooks", "hooks.json");
  if (!fs.existsSync(templatePath)) return false;
  let prior;
  let template;
  try {
    prior = JSON.parse(fs.readFileSync(discovered, "utf8"));
    template = JSON.parse(fs.readFileSync(templatePath, "utf8"));
  } catch {
    return false;
  }
  const body = patchedGrokHooksBody(template, packageRoot, targetDir, {
    keptHookEnv: keptGrokHookEnv(prior),
  });
  writeFileIfChanged(discovered, body);
  log("grok-bridge", "kept machine hook env; refreshed .grok/hooks/0xray.json", "info", {
    dest: discovered,
  });
  return true;
}

function installGrokBridge(targetDir, packageRoot, log, opts) {
  const sourceDir = findGrokPluginSource(packageRoot);
  if (!sourceDir) {
    log("grok-bridge", "skipped", "warn", { reason: "grok plugin source missing" });
    return;
  }

  const env = (opts && opts.env) || process.env;
  const machine = (opts && opts.machineHome) || machineHome();
  const ephemeral = isEphemeralInstallRoot(targetDir);
  const isolated = isIsolatedHome(env, machine);
  const targets = resolveGrokPluginDests(targetDir, env, machine);

  if (ephemeral) {
    log("grok-bridge", "skip machine ~/.grok plugin — ephemeral consumer", "info");
  } else if (isolated) {
    log("grok-bridge", "skip machine ~/.grok plugin — isolated HOME", "info");
  } else if (!machineBridgesOptedIn(env)) {
    log("grok-bridge", "skip machine ~/.grok plugin — project-scoped wear (XRAY_MACHINE_BRIDGES unset)", "info");
    noteMachineBridgesSkipped();
  } else {
    log("grok-bridge", "skip machine ~/.grok plugin — project-scoped wear", "info");
    const durable = settlePackageRoot(packageRoot, targetDir);
    scrubEphemeralMachineGrokPins(machine, durable);
    retargetHomeGrokHooks(machine, durable);
  }

  for (const dest of targets) {
    if (wouldClobberMachineGrok(dest, env, machine)) {
      log("grok-bridge", "refuse-machine-grok-clobber", "error", {
        dest,
        machinePlugin: path.join(machine, ".grok", "plugins", "0xray"),
      });
      refreshKeptMachineGrokHooks(targetDir, packageRoot, log);
      continue;
    }
    const rel = dest.startsWith(machine) ? dest.replace(machine, "~") : path.relative(targetDir, dest);
    const settled = grokPluginSettled(sourceDir, dest, packageRoot, targetDir);
    let placed = false;
    if (settled) {
      wearIo.skips += 1;
      placed = true;
    } else {
      placed = copyPluginDir(sourceDir, dest);
    }
    if (placed) {
      if (!plantIncludesMill(targetDir, packageRoot)) {
        stripCatalogSkills(path.join(dest, "skills"), packageRoot);
      }
      log("grok-bridge", "plugin copied", "info", { path: rel || dest });
      writePluginMcpJson(dest, targetDir, log, "grok-bridge");
      patchGrokHooks(dest, packageRoot, targetDir, log, "grok-bridge");
      const copied = syncCostumeSkills(path.join(dest, "skills"), packageRoot, targetDir);
      if (copied > 0) log("grok-bridge", `plugin skills synced (${copied})`, "info", { path: rel });
    }
  }

  if (isolated && !ephemeral) {
    const home = processHome(env);
    const grokGlobalSkills = path.join(home, ".grok", "skills");
    const globalCopied = syncCostumeSkills(grokGlobalSkills, packageRoot, targetDir);
    if (globalCopied > 0) {
      log("grok-bridge", `global skills synced (${globalCopied})`, "info", { path: grokGlobalSkills });
    }
  }
  registerGrokMcpServers(targetDir, log, env);
}

function installHermesBridge(targetDir, packageRoot, log) {
  const sources = [
    path.join(packageRoot, "dist", "integrations", "hermes-agent"),
    path.join(packageRoot, "src", "integrations", "hermes-agent"),
  ];
  const sourceDir = sources.find((p) => fs.existsSync(p));
  if (!sourceDir) {
    log("hermes-bridge", "skipped", "warn", { reason: "hermes plugin source missing" });
    return;
  }

  const ephemeral = isEphemeralInstallRoot(targetDir);
  const machineWrites = machineBridgesOptedIn();
  const isolated = isIsolatedHome() || !machineWrites;
  const machine = machineHome();
  if (!ephemeral && !isIsolatedHome() && !machineWrites) noteMachineBridgesSkipped();
  const targetPluginDir =
    ephemeral || isolated
      ? path.join(targetDir, ".hermes", "plugins", "xray-hermes")
      : path.join(machine, ".hermes", "plugins", "xray-hermes");
  if (isolated) {
    log("hermes-bridge", "skip machine ~/.hermes plugin — isolated HOME or XRAY_MACHINE_BRIDGES unset", "info");
  }
  fs.mkdirSync(targetPluginDir, { recursive: true });
  const hermesMcp = pluginMcpBody(targetDir);
  for (const entry of fs.readdirSync(sourceDir)) {
    const src = path.join(sourceDir, entry);
    const dst = path.join(targetPluginDir, entry);
    if (entry === ".mcp.json" && sameFileBytes(dst, hermesMcp)) {
      if (!adoptSourceMode(src, dst)) wearIo.skips += 1;
      continue;
    }
    copyEntryIfChanged(src, dst);
  }
  const helperSrc = path.join(packageRoot, "scripts", "helpers", "find-project-root.mjs");
  const helperDst = path.join(targetPluginDir, "scripts", "helpers", "find-project-root.mjs");
  if (!fs.existsSync(helperDst)) copyHermesFindProjectRootHelper(packageRoot, targetPluginDir);
  else if (fs.existsSync(helperSrc)) copyFileIfChanged(helperSrc, helperDst);
  if (!ephemeral && !isolated && copyHermesHookRuntimes(packageRoot)) {
    log("hermes-bridge", "hook runtimes copied", "info", { path: "~/.hermes/plugins/hooks" });
  }
  log(
    "hermes-bridge",
    "plugin copied",
    "info",
    { path: ephemeral || isolated ? path.relative(targetDir, targetPluginDir) : "~/.hermes/plugins/xray-hermes" },
  );

  writePluginMcpJson(targetPluginDir, targetDir, log, "hermes-bridge");

  const copied = syncCostumeSkills(path.join(targetPluginDir, "skills"), packageRoot, targetDir);
  if (copied > 0) log("hermes-bridge", `skills synced (${copied})`, "info");

  const rootMarker = path.join(targetPluginDir, "xray-consumer-root.txt");
  if (!isEphemeralInstallRoot(targetDir)) {
    writeFileIfChanged(rootMarker, targetDir + "\n");
    log("hermes-bridge", "consumer root marker written", "info");
  } else {
    log("hermes-bridge", "skip machine consumer marker — ephemeral consumer", "info");
  }

  if (!ephemeral && !isolated) {
    try {
      const result = wireHermesBridge(targetDir);
      log("hermes-bridge", `mcp_servers wired (${result.count} servers)`, "info");
    } catch (e) {
      log("hermes-bridge", "mcp_servers wire failed", "warn", { error: e.message });
    }
  }
}

function installOpenclawBridge(targetDir, packageRoot, log) {
  const configPath = path.join(targetDir, ".xray", "config", "openclaw.json");
  if (!fs.existsSync(configPath)) {
    const configDir = path.dirname(configPath);
    fs.mkdirSync(configDir, { recursive: true });
    const sampleConfig = {
      gatewayUrl: "ws://127.0.0.1:18789",
      authToken: process.env.OPENCLAW_AUTH_TOKEN || "",
      deviceId: process.env.OPENCLAW_DEVICE_ID || "your-device-id",
      autoReconnect: true,
      maxReconnectAttempts: 5,
      reconnectDelay: 1000,
      apiServer: {
        enabled: true,
        port: 18431,
        host: "127.0.0.1",
        ...(process.env.OPENCLAW_API_KEY ? { apiKey: process.env.OPENCLAW_API_KEY } : {}),
      },
      hooks: {
        enabled: true,
        toolBefore: true,
        toolAfter: true,
        includeArgs: true,
        includeResult: true,
      },
      enabled: true,
      debug: false,
      logLevel: "info",
    };
    writeFileIfChanged(configPath, JSON.stringify(sampleConfig, null, 2) + "\n");
    log("openclaw-bridge", "config created", "info", { path: ".xray/config/openclaw.json" });
  }

  const ephemeralOpenclaw = isEphemeralInstallRoot(targetDir);
  const isolatedOpenclaw = isIsolatedHome() || !machineBridgesOptedIn();
  if (!ephemeralOpenclaw && !isIsolatedHome() && !machineBridgesOptedIn()) noteMachineBridgesSkipped();
  if (!ephemeralOpenclaw && !isolatedOpenclaw) {
    const copied = syncCostumeSkills(
      path.join(machineHome(), ".openclaw", "skills"),
      packageRoot,
      targetDir,
    );
    if (copied > 0) {
      log("openclaw-bridge", `skills synced (${copied})`, "info", { path: "~/.openclaw/skills/" });
    }
  } else {
    log(
      "openclaw-bridge",
      isolatedOpenclaw
        ? "skip machine ~/.openclaw skills — isolated HOME or XRAY_MACHINE_BRIDGES unset"
        : "skip machine ~/.openclaw skills — ephemeral consumer",
      "info",
    );
  }

  if (!ephemeralOpenclaw && !isolatedOpenclaw) {
    try {
      const result = wireOpenClawBridge(targetDir);
      log("openclaw-bridge", `openclaw.json mcp wired (${result.count} servers)`, "info", {
        method: result.method,
      });
    } catch (e) {
      log("openclaw-bridge", "openclaw.json mcp wire failed", "warn", { error: e.message });
    }
  }

  if (!ephemeralOpenclaw && !isolatedOpenclaw) {
    const hook = installOpenClawHostWear(packageRoot, targetDir);
    if (hook) log("openclaw-bridge", "PreToolUse hook installed", "info", { path: hook });
    if (maybeWriteOpenClawCliBackend()) {
      log("openclaw-bridge", "opencode-cli backend written", "info");
    }
  } else {
    log(
      "openclaw-bridge",
      isolatedOpenclaw
        ? "skip machine PreToolUse wear — isolated HOME or XRAY_MACHINE_BRIDGES unset"
        : "skip machine PreToolUse wear — ephemeral consumer",
      "info",
    );
  }

  const recorded = recordOpenClawProjectPlugin(targetDir, packageRoot);
  if (recorded) {
    log("openclaw-bridge", "project plugin path recorded", "info", { path: recorded });
  }
}

const XRAY_CONFIG_FILES = ["codex.json", "features.json", "features.schema.json", "config.json"];

/** Consumer JSON configs merge on upgrade — consumer values win; shipped fills new keys. */
const MERGE_CONFIG_FILES = new Set(["features.json", "config.json", "codex.json"]);

function readPackageVersion(packageRoot) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(packageRoot, "package.json"), "utf8"));
    return pkg.version || null;
  } catch {
    return null;
  }
}

function writeJsonFile(filePath, data) {
  const body = `${JSON.stringify(data, null, 2)}\n`;
  if (sameFileBytes(filePath, body)) {
    wearIo.skips += 1;
    return false;
  }
  fs.writeFileSync(filePath, body);
  wearIo.writes += 1;
  return true;
}

function applyResolvedMemoryRouting(dst, targetDir) {
  try {
    const features = JSON.parse(fs.readFileSync(dst, "utf8"));
    const next = enableMemoryRoutingIfResolves(features, targetDir);
    if (!next.changed) return false;
    return writeJsonFile(dst, next.features);
  } catch {
    /* leftover default stays off when features.json is unreadable */
    return false;
  }
}

function deployXrayConfigFile(file, src, dst, packageRoot, targetDir) {
  if (!fs.existsSync(dst)) {
    copyFileIfChanged(src, dst);
    if (file === "features.json") applyResolvedMemoryRouting(dst, targetDir);
    return true;
  }

  if (file === "features.schema.json") {
    if (fs.statSync(src).mtime > fs.statSync(dst).mtime) {
      return copyFileIfChanged(src, dst);
    }
    wearIo.skips += 1;
    return false;
  }

  if (MERGE_CONFIG_FILES.has(file)) {
    try {
      const shipped = JSON.parse(fs.readFileSync(src, "utf8"));
      const consumer = JSON.parse(fs.readFileSync(dst, "utf8"));
      const merged = deepMerge(shipped, consumer);
      if (file === "features.json") {
        const pkgVersion = readPackageVersion(packageRoot);
        if (pkgVersion) merged.version = pkgVersion;
        else if (shipped.version) merged.version = shipped.version;
        // v3: existing consumers without suit_temperament stay guided on upgrade.
        // Fresh copy (dst missing) already returned above with shipped auto.
        const hadTemperament =
          consumer.suit_temperament &&
          typeof consumer.suit_temperament === "object" &&
          consumer.suit_temperament.profile;
        if (!hadTemperament) {
          merged.suit_temperament = {
            ...(merged.suit_temperament || {}),
            profile: "guided",
          };
        }
        const wroteMerged = writeJsonFile(dst, merged);
        const wroteRouting = applyResolvedMemoryRouting(dst, targetDir);
        return wroteMerged || wroteRouting;
      }
      return writeJsonFile(dst, merged);
    } catch {
      if (fs.statSync(src).mtime > fs.statSync(dst).mtime) {
        const wrote = copyFileIfChanged(src, dst);
        if (file === "features.json") applyResolvedMemoryRouting(dst, targetDir);
        return wrote;
      }
      wearIo.skips += 1;
      return false;
    }
  }

  if (fs.statSync(src).mtime > fs.statSync(dst).mtime) {
    return copyFileIfChanged(src, dst);
  }
  wearIo.skips += 1;
  return false;
}

function resolveXrayConfigSource(packageRoot, file) {
  // Shipped SSOT: xray/ template wins over dev .xray/ runtime copy (P0.2)
  const xrayDir = path.join(packageRoot, "xray", file);
  if (fs.existsSync(xrayDir)) return xrayDir;
  const dotXray = path.join(packageRoot, ".xray", file);
  if (fs.existsSync(dotXray)) return dotXray;
  return null;
}

function deployXrayConfig(targetDir, packageRoot, log) {
  const xrayTargetDir = path.join(targetDir, ".xray");
  const hasAnySource = XRAY_CONFIG_FILES.some((file) => resolveXrayConfigSource(packageRoot, file));
  if (!hasAnySource) return;

  if (!fs.existsSync(xrayTargetDir)) fs.mkdirSync(xrayTargetDir, { recursive: true });
  let copied = 0;
  for (const file of XRAY_CONFIG_FILES) {
    const src = resolveXrayConfigSource(packageRoot, file);
    const dst = path.join(xrayTargetDir, file);
    if (!src) continue;
    if (deployXrayConfigFile(file, src, dst, packageRoot, targetDir)) {
      copied++;
    }
  }
  if (copied > 0) log("xray-config", `${copied} files deployed`, "info", { path: ".xray/" });
  return copied;
}

const CURSOR_HOOK_SCRIPTS = [
  "xray-cloud-hook.sh",
  "pre-tool-use.sh",
  "pre-compact.sh",
  "after-file-edit.sh",
  "before-read-file.sh",
  "before-shell-execution.sh",
];

/** Five Cursor hook events 0xray ships. preCompact is one of them.
 * Dogfood `.cursor/hooks` also holds the shared runner and invoke-probe.sh;
 * those are not hook events. */
const CURSOR_HOOK_EVENTS = [
  ["preToolUse", "pre-tool-use.sh"],
  ["preCompact", "pre-compact.sh"],
  ["afterFileEdit", "after-file-edit.sh"],
  ["beforeShellExecution", "before-shell-execution.sh"],
  ["beforeReadFile", "before-read-file.sh"],
];

const CURSOR_GATE_EVENTS = new Set(["preToolUse", "beforeShellExecution", "beforeReadFile"]);

const CURSOR_WEAR_BACKUP = "hooks.json.xray-before";

const CLOUD_SAFE_CURSOR_HOOKS = {
  version: 1,
  hooks: {
    preToolUse: [{ command: ".cursor/hooks/pre-tool-use.sh", failClosed: true }],
    preCompact: [{ command: ".cursor/hooks/pre-compact.sh" }],
    afterFileEdit: [{ command: ".cursor/hooks/after-file-edit.sh" }],
    beforeShellExecution: [{ command: ".cursor/hooks/before-shell-execution.sh", failClosed: true }],
    beforeReadFile: [{ command: ".cursor/hooks/before-read-file.sh", failClosed: true }],
  },
};

function resolveCursorHooksTemplate(packageRoot) {
  const src = path.join(packageRoot, "src", "integrations", "cursor", "hooks", "hooks.json");
  if (fs.existsSync(src)) return src;
  const dist = path.join(packageRoot, "dist", "integrations", "cursor", "hooks", "hooks.json");
  if (fs.existsSync(dist)) return dist;
  return null;
}

function resolveCursorHookScriptDir(packageRoot) {
  const src = path.join(packageRoot, "src", "integrations", "cursor", "hooks");
  if (fs.existsSync(path.join(src, "xray-cloud-hook.sh"))) return src;
  const dist = path.join(packageRoot, "dist", "integrations", "cursor", "hooks");
  if (fs.existsSync(path.join(dist, "xray-cloud-hook.sh"))) return dist;
  return null;
}

function isEnvAssignmentCursorCommand(command) {
  const cmd = String(command || "");
  return (
    /XRAY_AI_PATH=/.test(cmd) ||
    /XRAY_HOOK_EVENT=/.test(cmd) ||
    /invoke-probe\.sh/.test(cmd) ||
    /\$\{XRAY_AI_PATH/.test(cmd) ||
    /^\s*node\s+/.test(cmd)
  );
}

function isRelativeCursorHookCommand(command) {
  return /^\.cursor\/hooks\/[\w.-]+\.sh$/.test(String(command || ""));
}

function mergeCloudSafeCursorHooks(existing) {
  const next =
    existing && typeof existing === "object" ? { ...existing, hooks: { ...(existing.hooks || {}) } } : { version: 1, hooks: {} };
  next.version = 1;
  for (const [name, entries] of Object.entries(CLOUD_SAFE_CURSOR_HOOKS.hooks)) {
    const current = next.hooks[name];
    const leftover = Array.isArray(current) && current.some((h) => isEnvAssignmentCursorCommand(h && h.command));
    const missingRelative =
      !Array.isArray(current) || !current.some((h) => isRelativeCursorHookCommand(h && h.command));
    if (!current || leftover || missingRelative) {
      next.hooks[name] = entries;
    } else if (entries[0].failClosed) {
      // Gate events fail closed: our relative entry gets failClosed even on an existing hooks.json (re-wear upgrades it).
      next.hooks[name] = current.map((h) => (h && isRelativeCursorHookCommand(h.command) ? { ...h, failClosed: true } : h));
    }
  }
  return next;
}

function fastenCursorHookScripts(targetDir, packageRoot, log) {
  const srcDir = resolveCursorHookScriptDir(packageRoot);
  const destDir = path.join(targetDir, ".cursor", "hooks");
  fs.mkdirSync(destDir, { recursive: true });
  if (!srcDir) {
    log("cursor-bridge", "hook scripts missing", "warn", { reason: "xray-cloud-hook.sh not in src or dist" });
    return 0;
  }
  let copied = 0;
  for (const name of CURSOR_HOOK_SCRIPTS) {
    const src = path.join(srcDir, name);
    if (!fs.existsSync(src)) continue;
    const dest = path.join(destDir, name);
    if (fs.existsSync(dest)) {
      let body = "";
      try {
        body = shellWithoutComments(fs.readFileSync(dest, "utf8"));
      } catch {
        body = "";
      }
      // Keep a different script that does not launch our runner. The copy we
      // wrote still gets its mode restored on the next wear.
      const same = sameFileBytes(dest, fs.readFileSync(src));
      if (!same && !body.includes("xray-cloud-hook.sh")) {
        log("cursor-bridge", "kept user hook script", "info", { path: dest });
        continue;
      }
    }
    copyFileIfChanged(src, dest);
    chmodIfNeeded(dest, 0o755);
    copied++;
  }
  return copied;
}

/**
 * Multi-repo Cloud workspaces bind hooks at the daemon cwd (e.g. /agent),
 * not the primary git checkout. Fasten that root too when it is visible.
 */
function resolveCursorWorkspaceRoot(targetDir) {
  const envRoot = process.env.CURSOR_PROJECT_DIR;
  if (envRoot) {
    const resolved = path.resolve(envRoot);
    if (fs.existsSync(resolved) && resolved !== path.resolve(targetDir)) {
      return resolved;
    }
  }
  let dir = path.resolve(targetDir);
  for (let i = 0; i < 6; i += 1) {
    const parent = path.dirname(dir);
    if (parent === dir) break;
    if (
      fs.existsSync(path.join(parent, "repos", "xray")) ||
      fs.existsSync(path.join(parent, "repos", "repertoire"))
    ) {
      return parent;
    }
    dir = parent;
  }
  return null;
}

function fastenCursorHooksAt(targetDir, packageRoot, log) {
  try {
    return fastenCursorHooksAtUnsafe(targetDir, packageRoot, log);
  } catch (err) {
    log("cursor-bridge", "workspace fasten skipped", "warn", {
      target: targetDir,
      error: err && err.message ? err.message : String(err),
    });
    return null;
  }
}

function writeCursorProjectMcp(targetDir, log) {
  const src = path.join(targetDir, ".mcp.json");
  if (!fs.existsSync(src)) return false;
  const dest = path.join(targetDir, ".cursor", "mcp.json");
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const body = fs.readFileSync(src, "utf8");
  writeFileIfChanged(dest, body.endsWith("\n") ? body : `${body}\n`);
  log("cursor-bridge", "mcp.json written", "info", { path: dest });
  return true;
}

function fastenCursorHooksAtUnsafe(targetDir, packageRoot, log) {
  writeCursorProjectMcp(targetDir, log);
  const dest = path.join(targetDir, ".cursor", "hooks.json");
  const copied = fastenCursorHookScripts(targetDir, packageRoot, log);
  let existing = null;
  if (fs.existsSync(dest)) {
    try {
      existing = JSON.parse(fs.readFileSync(dest, "utf8"));
    } catch (err) {
      throw new Error(`cursor-wear: refusing to edit ${dest}: ${err.message}. Wrote nothing.`);
    }
  }
  const template = resolveCursorHooksTemplate(packageRoot);
  if (!existing && !template) {
    log("cursor-bridge", "skipped", "warn", { reason: "cursor hooks template missing", target: targetDir });
    return null;
  }
  const next = mergeCloudSafeCursorHooks(existing);
  const body = `${JSON.stringify(next, null, 2)}\n`;
  const previousText = fs.existsSync(dest) ? fs.readFileSync(dest, "utf8") : null;
  if (previousText !== body) {
    saveCursorWearSnapshot(targetDir, previousText, body);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    writeFileIfChanged(dest, body);
  }
  log("cursor-bridge", existing ? "hooks.json rewritten cloud-safe" : "hooks.json fastened", "info", {
    path: dest,
    scripts: copied,
  });
  return dest;
}

/**
 * Fifth wear: project `.cursor/hooks.json` + relative `.cursor/hooks/*.sh`.
 * Cloud execs argv[0] without a shell — leftover `XRAY_AI_PATH=` one-liners never start.
 * Also fasten the daemon workspace root on multi-repo Cloud seats.
 */
function parseExecDaemonCmdline(parts) {
  if (!Array.isArray(parts) || parts.length === 0) return null;
  const joined = parts.join(" ");
  if (!joined.includes("exec-daemon")) return null;
  let port = "";
  let token = "";
  for (let i = 0; i < parts.length; i += 1) {
    const arg = parts[i];
    if (arg === "--port" || arg === "-p") port = parts[i + 1] || "";
    if (arg === "--auth-token" || arg === "--authToken") token = parts[i + 1] || "";
    if (typeof arg === "string" && arg.startsWith("--port=")) port = arg.slice("--port=".length);
    if (typeof arg === "string" && arg.startsWith("--auth-token=")) {
      token = arg.slice("--auth-token=".length);
    }
  }
  if (!port || !token) return null;
  return { port: String(port), token: String(token) };
}

function findLocalExecDaemon() {
  let names;
  try {
    names = fs.readdirSync("/proc");
  } catch {
    return null;
  }
  for (const name of names) {
    if (!/^\d+$/.test(name)) continue;
    let parts;
    try {
      parts = fs.readFileSync(path.join("/proc", name, "cmdline"), "utf8").split("\0");
    } catch {
      continue;
    }
    const parsed = parseExecDaemonCmdline(parts);
    if (parsed) return parsed;
  }
  return null;
}

function reloadCursorHostHooks(log) {
  const write =
    typeof log === "function"
      ? log
      : () => {
          /* noop */
        };
  try {
    const daemon = findLocalExecDaemon();
    if (!daemon) {
      write("cursor-bridge", "host reload skipped", "info", { reason: "no-local-daemon" });
      return false;
    }
    const script = [
      'const http = require("http");',
      "const req = http.request({",
      '  host: "127.0.0.1",',
      "  port: process.env.XRAY_RELOAD_PORT,",
      '  path: "/agent.v1.ControlService/ReloadAgentSkills",',
      '  method: "POST",',
      "  headers: {",
      '    "content-type": "application/json",',
      '    authorization: "Bearer " + process.env.XRAY_RELOAD_TOKEN,',
      '    "connect-protocol-version": "1",',
      "  },",
      "}, (res) => { res.resume(); res.on(\"end\", () => process.stdout.write(String(res.statusCode || 0))); });",
      "req.on(\"error\", () => process.exit(2));",
      "req.setTimeout(3000, () => { req.destroy(); process.exit(3); });",
      'req.end("{}");',
    ].join("\n");
    const status = execFileSync(process.execPath, ["-e", script], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        XRAY_RELOAD_PORT: String(daemon.port),
        XRAY_RELOAD_TOKEN: daemon.token,
      },
      timeout: 4000,
    }).trim();
    const code = Number(status);
    write("cursor-bridge", "host hooks reloaded", code === 200 ? "info" : "warn", {
      status: code,
      port: daemon.port,
    });
    return code === 200;
  } catch (err) {
    write("cursor-bridge", "host reload skipped", "warn", {
      error: err && err.message ? err.message : String(err),
    });
    return false;
  }
}

function consumerDistHooksReady(packageRoot) {
  const dir = path.join(packageRoot, "dist", "integrations", "cursor", "hooks");
  if (!fs.existsSync(path.join(dir, "xray-cloud-hook.sh"))) return false;
  return CURSOR_HOOK_EVENTS.every(([, script]) => fs.existsSync(path.join(dir, script)));
}

function installedHookCommand(fromDir, packageRoot, scriptName) {
  const abs = path.join(packageRoot, "dist", "integrations", "cursor", "hooks", scriptName);
  return path.relative(fromDir, abs).split(path.sep).join("/");
}

function installedCursorHookEntries(fromDir, packageRoot) {
  const hooks = {};
  for (const [event, script] of CURSOR_HOOK_EVENTS) {
    const entry = { command: installedHookCommand(fromDir, packageRoot, script) };
    // Gate events fail closed: Cursor denies when the hook crashes or prints no JSON.
    if (CURSOR_GATE_EVENTS.has(event)) entry.failClosed = true;
    hooks[event] = [entry];
  }
  return hooks;
}

/**
 * Ours only when the command points at the installed dist hook.
 * Legacy one-liners count only when they launch that same dist `.js`.
 * A user's `.cursor/hooks/pre-compact.sh` is not ours.
 */
function isXrayHookCommand(command) {
  const cmd = String(command || "").trim();
  if (!cmd) return false;
  if (/(?:^|[/\\])node_modules\/0xray\/dist\/integrations\/cursor\/hooks\/[\w.-]+\.sh$/.test(cmd)) {
    return true;
  }
  return (
    /XRAY_AI_PATH=/.test(cmd) &&
    /node_modules\/0xray\/dist\/integrations\/cursor\/hooks\/[\w.-]+\.js/.test(cmd)
  );
}

function shellWithoutComments(text) {
  return String(text)
    .split("\n")
    .map((line) => {
      if (/^\s*#/.test(line)) return "";
      const hash = line.indexOf("#");
      return hash === -1 ? line : line.slice(0, hash);
    })
    .join("\n");
}

function commandAlreadyRunsXrayHook(command, targetDir) {
  if (isXrayHookCommand(command)) return true;
  const match = /^(?:\.\/)?\.cursor\/hooks\/([\w.-]+\.sh)$/.exec(String(command || "").trim());
  if (!match || !targetDir) return false;
  const abs = path.join(path.resolve(targetDir), ".cursor", "hooks", match[1]);
  try {
    return shellWithoutComments(fs.readFileSync(abs, "utf8")).includes("xray-cloud-hook.sh");
  } catch {
    return false;
  }
}

/**
 * Stock event runner: shebang, optional HERE=, and one exec of xray-cloud-hook.sh.
 * Wear repoints that command at the installed dist script. A script with any
 * other line stays a user command.
 */
function isStockXrayDelegate(command, targetDir) {
  const match = /^(?:\.\/)?\.cursor\/hooks\/([\w.-]+\.sh)$/.exec(String(command || "").trim());
  if (!match || !targetDir) return false;
  const shipped = new Set(CURSOR_HOOK_EVENTS.map(([, script]) => script));
  if (!shipped.has(match[1])) return false;
  let text;
  try {
    text = fs.readFileSync(path.join(path.resolve(targetDir), ".cursor", "hooks", match[1]), "utf8");
  } catch {
    return false;
  }
  const lines = shellWithoutComments(text)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (!lines.some((line) => line.includes("xray-cloud-hook.sh"))) return false;
  return lines.every((line) => {
    if (line.startsWith("#!")) return true;
    if (line.startsWith("HERE=")) return true;
    return /^exec\b/.test(line) && line.includes("xray-cloud-hook.sh");
  });
}

function readPackageName(dir) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
    return pkg && typeof pkg.name === "string" ? pkg.name : "";
  } catch {
    return "";
  }
}

/** Factory dogfood checkout. Wear must not point its hooks at node_modules. */
function isFactoryNamedCheckout(dir) {
  return readPackageName(dir) === "0xray";
}

function scanJsonc(text) {
  let hasComments = false;
  let i = 0;
  let inString = false;
  let escape = false;
  while (i < text.length) {
    const c = text[i];
    const n = text[i + 1];
    if (inString) {
      if (escape) escape = false;
      else if (c === "\\") escape = true;
      else if (c === '"') inString = false;
      i += 1;
      continue;
    }
    if (c === '"') {
      inString = true;
      i += 1;
      continue;
    }
    if (c === "/" && n === "/") {
      hasComments = true;
      i += 2;
      while (i < text.length && text[i] !== "\n") i += 1;
      continue;
    }
    if (c === "/" && n === "*") {
      hasComments = true;
      const end = text.indexOf("*/", i + 2);
      if (end < 0) return { ok: false, reason: "unclosed block comment", hasComments: true };
      i = end + 2;
      continue;
    }
    i += 1;
  }
  if (inString) return { ok: false, reason: "unclosed string", hasComments };
  return { ok: true, hasComments };
}

function stripJsonComments(text) {
  let out = "";
  let i = 0;
  let inString = false;
  let escape = false;
  while (i < text.length) {
    const c = text[i];
    const n = text[i + 1];
    if (inString) {
      out += c;
      if (escape) escape = false;
      else if (c === "\\") escape = true;
      else if (c === '"') inString = false;
      i += 1;
      continue;
    }
    if (c === '"') {
      inString = true;
      out += c;
      i += 1;
      continue;
    }
    if (c === "/" && n === "/") {
      i += 2;
      while (i < text.length && text[i] !== "\n") i += 1;
      out += " ";
      continue;
    }
    if (c === "/" && n === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) break;
      i = end + 2;
      out += " ";
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

function refuseHooksEdit(hooksPath, reason) {
  throw new Error(`cursor-wear: refusing to edit ${hooksPath}: ${reason}. Wrote nothing.`);
}

function assertUniqueJsonKeys(text) {
  const tokens = tokenizeJsonc(text);
  const visit = (idx) => {
    const token = tokens[idx];
    if (!token) return;
    if (token.type === "{") {
      const obj = objectPairs(tokens, idx);
      for (const pair of obj.pairs) visit(pair.valIdx);
      return;
    }
    if (token.type === "[") {
      const close = matchingBracket(tokens, idx);
      for (const el of arrayElements(tokens, idx, close)) visit(el.startIdx);
    }
  };
  if (tokens.length) visit(0);
}

function parseHooksText(text, hooksPath) {
  const scan = scanJsonc(text);
  if (!scan.ok) refuseHooksEdit(hooksPath, scan.reason);
  try {
    assertUniqueJsonKeys(text);
  } catch (err) {
    refuseHooksEdit(hooksPath, err.message || String(err));
  }
  let parsed;
  try {
    parsed = JSON.parse(stripJsonComments(text));
  } catch (err) {
    refuseHooksEdit(hooksPath, `hooks.json is not valid JSONC (${err.message})`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    refuseHooksEdit(hooksPath, "hooks.json must be a JSON object");
  }
  return { parsed, hasComments: scan.hasComments };
}

function tokenizeJsonc(text) {
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (/\s/.test(c)) {
      i += 1;
      continue;
    }
    if (c === "/" && text[i + 1] === "/") {
      i += 2;
      while (i < text.length && text[i] !== "\n") i += 1;
      continue;
    }
    if (c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) throw new Error("unclosed block comment");
      i = end + 2;
      continue;
    }
    if (c === '"') {
      const start = i;
      i += 1;
      let escape = false;
      while (i < text.length) {
        if (escape) {
          escape = false;
          i += 1;
          continue;
        }
        if (text[i] === "\\") {
          escape = true;
          i += 1;
          continue;
        }
        if (text[i] === '"') {
          i += 1;
          break;
        }
        i += 1;
      }
      tokens.push({ type: "string", start, end: i, value: JSON.parse(text.slice(start, i)) });
      continue;
    }
    if ("{}[],:".includes(c)) {
      tokens.push({ type: c, start: i, end: i + 1 });
      i += 1;
      continue;
    }
    const atom = /^(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(text.slice(i));
    if (atom) {
      tokens.push({ type: "atom", start: i, end: i + atom[0].length, value: atom[0] });
      i += atom[0].length;
      continue;
    }
    throw new Error(`unexpected token at ${i}`);
  }
  return tokens;
}

function matchingBracket(tokens, openIdx) {
  const open = tokens[openIdx] && tokens[openIdx].type;
  if (open !== "{" && open !== "[") return -1;
  const close = open === "{" ? "}" : "]";
  let depth = 0;
  for (let i = openIdx; i < tokens.length; i += 1) {
    const type = tokens[i].type;
    if (type === "{" || type === "[") depth += 1;
    else if (type === "}" || type === "]") {
      depth -= 1;
      if (depth === 0) return type === close ? i : -1;
    }
  }
  return -1;
}

function objectPairs(tokens, openIdx) {
  const closeIdx = matchingBracket(tokens, openIdx);
  if (closeIdx < 0) throw new Error("unbalanced braces");
  const pairs = [];
  let i = openIdx + 1;
  while (i < closeIdx) {
    const keyTok = tokens[i];
    if (!keyTok || keyTok.type !== "string" || !tokens[i + 1] || tokens[i + 1].type !== ":") {
      throw new Error("unexpected object entry");
    }
    const valIdx = i + 2;
    const val = tokens[valIdx];
    if (!val) throw new Error("missing value");
    let valEnd = valIdx;
    if (val.type === "{" || val.type === "[") {
      valEnd = matchingBracket(tokens, valIdx);
      if (valEnd < 0) throw new Error("unbalanced braces");
    }
    if (pairs.some((pair) => pair.key === keyTok.value)) {
      throw new Error(`duplicate key ${JSON.stringify(keyTok.value)}`);
    }
    pairs.push({ key: keyTok.value, keyIdx: i, valIdx, valEnd });
    i = valEnd + 1;
    if (i < closeIdx && tokens[i] && tokens[i].type === ",") i += 1;
  }
  return { closeIdx, pairs };
}

function arrayElements(tokens, openIdx, closeIdx) {
  const elements = [];
  let i = openIdx + 1;
  while (i < closeIdx) {
    const token = tokens[i];
    if (!token || token.type === ",") {
      i += 1;
      continue;
    }
    let end = i;
    if (token.type === "{" || token.type === "[") {
      end = matchingBracket(tokens, i);
      if (end < 0) throw new Error("unbalanced braces");
    }
    elements.push({ startIdx: i, endIdx: end });
    i = end + 1;
  }
  return elements;
}

function commandOfObject(tokens, startIdx) {
  const obj = objectPairs(tokens, startIdx);
  const cmd = obj.pairs.find((pair) => pair.key === "command");
  if (!cmd) return null;
  const val = tokens[cmd.valIdx];
  if (!val || val.type !== "string") return null;
  return { value: val.value, token: val };
}

function applyTextEdits(text, edits) {
  const ordered = edits.slice().sort((a, b) => b.start - a.start || b.end - a.end);
  let out = text;
  for (const edit of ordered) {
    out = out.slice(0, edit.start) + edit.insert + out.slice(edit.end);
  }
  return out;
}

function ownedDeletionEdits(tokens, elements) {
  const claimed = new Set();
  const edits = [];
  for (const el of elements) {
    const startTok = tokens[el.startIdx];
    const endTok = tokens[el.endIdx];
    let start = startTok.start;
    let end = endTok.end;
    const next = tokens[el.endIdx + 1];
    const prev = tokens[el.startIdx - 1];
    if (next && next.type === "," && !claimed.has(next.start)) {
      claimed.add(next.start);
      end = next.end;
    } else if (prev && prev.type === "," && !claimed.has(prev.start)) {
      claimed.add(prev.start);
      start = prev.start;
    }
    edits.push({ start, end, insert: "" });
  }
  return edits;
}

function renderEventEntry(command, failClosed) {
  return failClosed
    ? `{ "command": ${JSON.stringify(command)}, "failClosed": true }`
    : `{ "command": ${JSON.stringify(command)} }`;
}

function editJsoncHooks(text, xrayByEvent, targetDir) {
  let tokens;
  try {
    tokens = tokenizeJsonc(text);
  } catch (err) {
    throw new Error(err.message || String(err));
  }
  if (!tokens.length || tokens[0].type !== "{") throw new Error("hooks.json must be a JSON object");
  const root = objectPairs(tokens, 0);
  const edits = [];
  const hooksPair = root.pairs.find((pair) => pair.key === "hooks");
  if (!hooksPair) {
    const inner = Object.entries(xrayByEvent)
      .map(([event, entries]) => `"${event}": [${renderEventEntry(entries[0].command, entries[0].failClosed)}]`)
      .join(", ");
    const needsComma = root.pairs.length > 0;
    edits.push({
      start: tokens[root.closeIdx].start,
      end: tokens[root.closeIdx].start,
      insert: `${needsComma ? ", " : ""}"hooks": { ${inner} }`,
    });
    return applyTextEdits(text, edits);
  }
  if (tokens[hooksPair.valIdx].type !== "{") throw new Error("hooks is not an object");
  const hooksObj = objectPairs(tokens, hooksPair.valIdx);
  const missing = [];
  for (const [event, entries] of Object.entries(xrayByEvent)) {
    const command = entries[0].command;
    const failClosed = entries[0].failClosed === true;
    const pair = hooksObj.pairs.find((item) => item.key === event);
    if (!pair) {
      missing.push([event, command, failClosed]);
      continue;
    }
    if (tokens[pair.valIdx].type !== "[") throw new Error(`${event} is not an array`);
    const elements = arrayElements(tokens, pair.valIdx, pair.valEnd);
    const owned = [];
    const delegates = [];
    let coveredByRunner = false;
    for (const el of elements) {
      if (tokens[el.startIdx].type !== "{") continue;
      const cmd = commandOfObject(tokens, el.startIdx);
      if (!cmd) continue;
      if (isXrayHookCommand(cmd.value)) owned.push({ el, cmd });
      else if (isStockXrayDelegate(cmd.value, targetDir)) delegates.push({ el, cmd });
      else if (commandAlreadyRunsXrayHook(cmd.value, targetDir)) coveredByRunner = true;
    }
    if (coveredByRunner) {
      const drop = owned.map((item) => item.el).concat(delegates.map((item) => item.el));
      if (drop.length > 0) edits.push(...ownedDeletionEdits(tokens, drop));
      continue;
    }
    if (delegates.length > 0 && owned.length === 0) {
      const first = delegates[0];
      if (first.cmd.value !== command) {
        edits.push({
          start: first.cmd.token.start,
          end: first.cmd.token.end,
          insert: JSON.stringify(command),
        });
      }
      if (delegates.length > 1) {
        edits.push(...ownedDeletionEdits(tokens, delegates.slice(1).map((item) => item.el)));
      }
      continue;
    }
    if (delegates.length > 0) {
      edits.push(...ownedDeletionEdits(tokens, delegates.map((item) => item.el)));
    }
    if (owned.length === 0) {
      edits.push({
        start: tokens[pair.valEnd].start,
        end: tokens[pair.valEnd].start,
        insert: `${elements.length > 0 ? ", " : ""}${renderEventEntry(command, failClosed)}`,
      });
      continue;
    }
    const first = owned[0];
    if (first.cmd.value !== command) {
      edits.push({
        start: first.cmd.token.start,
        end: first.cmd.token.end,
        insert: JSON.stringify(command),
      });
    }
    if (failClosed && !objectPairs(tokens, first.el.startIdx).pairs.some((p) => p.key === "failClosed")) {
      // Re-wear upgrades an older entry: gate events fail closed.
      edits.push({ start: first.cmd.token.end, end: first.cmd.token.end, insert: ', "failClosed": true' });
    }
    if (owned.length > 1) {
      edits.push(...ownedDeletionEdits(tokens, owned.slice(1).map((item) => item.el)));
    }
  }
  if (missing.length > 0) {
    const rendered = missing
      .map(([event, command, failClosed]) => `"${event}": [${renderEventEntry(command, failClosed)}]`)
      .join(", ");
    edits.push({
      start: tokens[hooksObj.closeIdx].start,
      end: tokens[hooksObj.closeIdx].start,
      insert: `${hooksObj.pairs.length > 0 ? ", " : ""}${rendered}`,
    });
  }
  return applyTextEdits(text, edits);
}

function renderWornHooks(originalText, hooksPath, xrayByEvent, targetDir) {
  parseHooksText(originalText, hooksPath);
  try {
    return editJsoncHooks(originalText, xrayByEvent, targetDir);
  } catch (err) {
    refuseHooksEdit(hooksPath, err.message || String(err));
  }
  return "";
}

function stripOwnedHookEntries(text) {
  const tokens = tokenizeJsonc(text);
  if (!tokens.length || tokens[0].type !== "{") return text;
  const root = objectPairs(tokens, 0);
  const hooksPair = root.pairs.find((pair) => pair.key === "hooks");
  if (!hooksPair || tokens[hooksPair.valIdx].type !== "{") return text;
  const hooksObj = objectPairs(tokens, hooksPair.valIdx);
  const owned = [];
  for (const pair of hooksObj.pairs) {
    if (tokens[pair.valIdx].type !== "[") continue;
    const elements = arrayElements(tokens, pair.valIdx, pair.valEnd);
    for (const el of elements) {
      if (tokens[el.startIdx].type !== "{") continue;
      const cmd = commandOfObject(tokens, el.startIdx);
      if (cmd && isXrayHookCommand(cmd.value)) owned.push(el);
    }
  }
  return stripDanglingCommas(stripEmptyShippedEvents(applyTextEdits(text, ownedDeletionEdits(tokens, owned))));
}

function stripDanglingCommas(text) {
  const tokens = tokenizeJsonc(text);
  const edits = [];
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i].type !== ",") continue;
    const next = tokens[i + 1];
    if (next && (next.type === "}" || next.type === "]")) {
      edits.push({ start: tokens[i].start, end: next.start, insert: "" });
    }
  }
  return applyTextEdits(text, edits);
}

function stripEmptyShippedEvents(text) {
  const shipped = new Set(CURSOR_HOOK_EVENTS.map(([event]) => event));
  const tokens = tokenizeJsonc(text);
  if (!tokens.length || tokens[0].type !== "{") return text;
  const root = objectPairs(tokens, 0);
  const hooksPair = root.pairs.find((pair) => pair.key === "hooks");
  if (!hooksPair || tokens[hooksPair.valIdx].type !== "{") return text;
  const hooksObj = objectPairs(tokens, hooksPair.valIdx);
  const empty = [];
  for (const pair of hooksObj.pairs) {
    if (!shipped.has(pair.key) || tokens[pair.valIdx].type !== "[") continue;
    if (arrayElements(tokens, pair.valIdx, pair.valEnd).length === 0) {
      empty.push({ startIdx: pair.keyIdx, endIdx: pair.valEnd });
    }
  }
  return applyTextEdits(text, ownedDeletionEdits(tokens, empty));
}

/**
 * Keep every non-0xray entry. Add or replace only 0xray's shipped commands.
 * A second pass on the result is stable (same keys, same commands).
 */
function mergeInstalledCursorHooks(existing, xrayByEvent) {
  const sourceHooks =
    existing && existing.hooks && typeof existing.hooks === "object" && !Array.isArray(existing.hooks)
      ? existing.hooks
      : {};
  const names = Object.keys(sourceHooks);
  for (const name of Object.keys(xrayByEvent)) {
    if (!names.includes(name)) names.push(name);
  }
  const hooks = {};
  for (const name of names) {
    const current = Array.isArray(sourceHooks[name]) ? sourceHooks[name] : [];
    const shipped = xrayByEvent[name];
    if (!shipped) {
      hooks[name] = current.slice();
      continue;
    }
    const command = shipped[0].command;
    const extra = shipped[0].failClosed ? { failClosed: true } : {};
    let replaced = false;
    const next = [];
    for (const entry of current) {
      const cmd = entry && typeof entry === "object" ? entry.command : "";
      if (isXrayHookCommand(cmd)) {
        if (!replaced) {
          next.push({ ...entry, command, ...extra });
          replaced = true;
        }
        continue;
      }
      next.push(entry);
    }
    if (!replaced) next.push({ command, ...extra });
    hooks[name] = next;
  }
  const doc = {};
  if (existing && typeof existing === "object" && !Array.isArray(existing)) {
    for (const key of Object.keys(existing)) {
      if (key !== "hooks") doc[key] = existing[key];
    }
  }
  if (doc.version == null) doc.version = 1;
  doc.hooks = hooks;
  return doc;
}

function serializeHooksDoc(doc) {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

function wearStateDir(targetDir) {
  return path.join(path.resolve(targetDir), ".xray", "state", "cursor-hook-wear");
}

/**
 * The snapshot lives in the project, outside node_modules. Append its path to
 * $GIT_DIR/info/exclude when nothing already ignores it. exclude is local git
 * metadata, so a fresh repo's `git status` does not grow a new `.gitignore`.
 */
function ensureWearStateGitignored(targetDir) {
  const stateDir = wearStateDir(targetDir);
  const probe = path.join(stateDir, "meta.json");
  try {
    execFileSync("git", ["check-ignore", "-q", "--", probe], {
      cwd: targetDir,
      stdio: "ignore",
    });
    return;
  } catch (err) {
    const notARepo = !err || err.code === "ENOENT" || err.status === 128;
    const notIgnored = Boolean(err && err.status === 1);
    if (notARepo || !notIgnored) return;
  }
  let top = "";
  let excludeRel = "";
  try {
    top = execFileSync("git", ["rev-parse", "--show-toplevel"], {
      cwd: targetDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    excludeRel = execFileSync("git", ["rev-parse", "--git-path", "info/exclude"], {
      cwd: targetDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return;
  }
  if (!top || !excludeRel) return;
  const rel = path.relative(realPath(top), realPath(stateDir)).split(path.sep).join("/");
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return;
  const pattern = `${rel}/`;
  const excludeFile = path.resolve(targetDir, excludeRel);
  try {
    fs.mkdirSync(path.dirname(excludeFile), { recursive: true });
    const existing = fs.existsSync(excludeFile) ? fs.readFileSync(excludeFile, "utf8") : "";
    if (existing.split("\n").some((line) => line.trim() === pattern)) return;
    const suffix = existing.length === 0 || existing.endsWith("\n") ? "" : "\n";
    fs.appendFileSync(excludeFile, `${suffix}${pattern}\n`);
  } catch {
    // exclude not writable — snapshot is still under .xray/state/
  }
}

function wearStatePaths(targetDir) {
  const dir = wearStateDir(targetDir);
  return {
    dir,
    meta: path.join(dir, "meta.json"),
    backup: path.join(dir, CURSOR_WEAR_BACKUP),
    written: path.join(dir, "hooks.json.written"),
  };
}

function textHasDistHookEntries(text) {
  return /node_modules\/0xray\/dist\/integrations\/cursor\/hooks\/[\w.-]+\.sh/.test(String(text || ""));
}

function userBytesBeforeWear(previousText) {
  if (previousText == null) return null;
  if (!textHasDistHookEntries(previousText)) return previousText;
  return stripOwnedHookEntries(previousText);
}

function classifyCursorWearGit(targetDir) {
  try {
    execFileSync("git", ["--version"], { stdio: "ignore" });
  } catch {
    return "missing";
  }
  let bare = "";
  try {
    bare = execFileSync("git", ["rev-parse", "--is-bare-repository"], {
      cwd: targetDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    return "not-work-tree";
  }
  if (bare === "true") return "bare";
  let inside = "";
  try {
    inside = execFileSync("git", ["rev-parse", "--is-inside-work-tree"], {
      cwd: targetDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    return "not-work-tree";
  }
  if (inside !== "true") return "not-work-tree";
  return "ok";
}

function assertCursorWearGit(targetDir) {
  const kind = classifyCursorWearGit(targetDir);
  if (kind === "missing") throw new Error("cursor-wear: git is missing");
  if (kind === "bare") throw new Error("cursor-wear: bare repository");
  if (kind === "not-work-tree") throw new Error("cursor-wear: not a git work tree");
}

const CURSOR_HOOKS_SKIPPED_LINE =
  "cursor-wear: project hooks and .cursor/mcp.json written; git hooks skipped because this folder is not a git checkout\n";

function syncSetupSkillsAndRootLinks(packageRoot, targetDir) {
  require("./setup.cjs").syncSetupSkillsAndRootLinks(packageRoot, targetDir);
}

/**
 * A worn skill whose bytes match the package file, or a body of that skill
 * shipped since v4.0.0, is the old mirror. A different body still throws.
 */
function wornSkillMatchesPackage(packageRoot, targetDir, name) {
  const { wornSkillIsShippedMirror } = require("../foundry/mint-suit.cjs");
  const distSkills = path.join(packageRoot, "dist", "skills");
  const srcSkills = path.join(packageRoot, "src", "skills");
  const source = fs.existsSync(path.join(distSkills, name, "SKILL.md"))
    ? distSkills
    : srcSkills;
  const packaged = path.join(source, name, "SKILL.md");
  if (!fs.existsSync(packaged)) return false;
  let saw = false;
  for (const parts of ROLE_SKILL_DIRS) {
    const worn = path.join(targetDir, ...parts, name, "SKILL.md");
    if (!fs.existsSync(worn)) continue;
    saw = true;
    if (!wornSkillIsShippedMirror(name, worn, packaged)) return false;
  }
  return saw;
}

function isSetupSkillMirrorDump(err, packageRoot, targetDir) {
  if (!err || err.code !== "FOUNDRY_COSTUME_DUMP") return false;
  if (!Array.isArray(err.extraSkills) || err.extraSkills.length === 0) return false;
  if (Array.isArray(err.extraAgents) && err.extraAgents.length > 0) return false;
  return err.extraSkills.every((name) => wornSkillMatchesPackage(packageRoot, targetDir, name));
}

function packageShipsConsumerSuit(packageRoot) {
  return fs.existsSync(path.join(packageRoot, "AGENTS-consumer.md"));
}

/**
 * Consumer wear files: AGENTS.md, .gitignore, repertoire link, .xray config,
 * bridges, mill plant (mill + inspect), and the scripts and dist links.
 * Catalog skills and role files stay worn. Costume does not strip them.
 * Does not install Cursor hooks or git hooks.
 * Existing user files follow the 4.0.28 guards inside those functions.
 */

const ROLE_SKILL_DIRS = [
  [".opencode", "skills"],
  [".grok", "plugins", "0xray", "skills"],
  [".hermes", "plugins", "xray-hermes", "skills"],
  [".openclaw", "skills"],
];

function installConsumerProjectFiles(packageRoot, targetDir, log) {
  const write = typeof log === "function" ? log : () => {};
  if (!isConsumerInstall(packageRoot, targetDir) || !packageShipsConsumerSuit(packageRoot)) {
    return false;
  }
  preflightCostumeDump(packageRoot, targetDir);
  const { deployManagedAgents } = require("./postinstall.cjs");
  const { applyConsumerGitignore } = require("./consumer-gitignore.cjs");
  const { mintConsumerSuit } = require("../foundry/mint-suit.cjs");
  deployManagedAgents(packageRoot, targetDir, write);
  applyConsumerGitignore(targetDir, packageRoot);
  wearVendoredRepertoire(packageRoot, targetDir, write);
  deployXrayConfig(targetDir, packageRoot, write);
  deployProjectMcpJson(targetDir, write);
  mergeOpencodeJson(targetDir, packageRoot, write);
  installOpencodeBridge(targetDir, packageRoot, write);
  installGrokBridge(targetDir, packageRoot, write);
  installHermesBridge(targetDir, packageRoot, write);
  installOpenclawBridge(targetDir, packageRoot, write);
  try {
    mintConsumerSuit(packageRoot, targetDir, write);
  } catch (err) {
    if (!isSetupSkillMirrorDump(err, packageRoot, targetDir)) throw err;
  }
  syncSetupSkillsAndRootLinks(packageRoot, targetDir);
  require("./suit-seat.cjs").seedSuitPages(targetDir, packageRoot);
  return true;
}

/**
 * 4.0.28 consumer postinstall, minus Cursor hooks and git hooks.
 * Used only when the folder is not a git work tree.
 */
function wearSuitSkippingCursorHooks(packageRoot, targetDir, log) {
  const write = typeof log === "function" ? log : () => {};
  if (!installConsumerProjectFiles(packageRoot, targetDir, write)) {
    if (!isConsumerInstall(packageRoot, targetDir)) {
      wearVendoredRepertoire(packageRoot, targetDir, write);
    }
    syncSetupSkillsAndRootLinks(packageRoot, targetDir);
  }
  fastenCursorHooksAt(targetDir, packageRoot, write);
  process.stderr.write(CURSOR_HOOKS_SKIPPED_LINE);
}

function isGitTracked(targetDir, rel) {
  try {
    execFileSync("git", ["ls-files", "--error-unmatch", "--", rel], {
      cwd: targetDir,
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
}

function byteMismatch(expected, actual) {
  if (expected == null && actual == null) return "both missing";
  if (expected == null) return `file exists (${actual.length} bytes) but the snapshot has no written copy`;
  if (actual == null) return `file is missing; snapshot wrote ${expected.length} bytes`;
  const a = expected.toString("utf8");
  const b = actual.toString("utf8");
  let i = 0;
  const n = Math.min(a.length, b.length);
  while (i < n && a.charCodeAt(i) === b.charCodeAt(i)) i += 1;
  return `differs at byte ${i} (snapshot ${expected.length} bytes, file ${actual.length} bytes)`;
}

function removeWearExcludeLine(targetDir) {
  let top = "";
  let excludeRel = "";
  try {
    top = execFileSync("git", ["rev-parse", "--show-toplevel"], {
      cwd: targetDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    excludeRel = execFileSync("git", ["rev-parse", "--git-path", "info/exclude"], {
      cwd: targetDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return;
  }
  if (!top || !excludeRel) return;
  const rel = path.relative(top, wearStateDir(targetDir)).split(path.sep).join("/");
  if (!rel || rel.startsWith("..")) return;
  const pattern = `${rel}/`;
  const excludeFile = path.resolve(targetDir, excludeRel);
  if (!fs.existsSync(excludeFile)) return;
  const lines = fs.readFileSync(excludeFile, "utf8").split("\n");
  const next = lines.filter((line) => line.trim() !== pattern);
  if (next.length === lines.length) return;
  writeFileIfChanged(excludeFile, next.join("\n"));
}

function saveCursorWearSnapshot(targetDir, previousText, writtenBody) {
  ensureWearStateGitignored(targetDir);
  const paths = wearStatePaths(targetDir);
  fs.mkdirSync(paths.dir, { recursive: true });
  let existed;
  let cursorDirExisted;
  let also = [];
  if (fs.existsSync(paths.meta)) {
    const prev = JSON.parse(fs.readFileSync(paths.meta, "utf8"));
    existed = Boolean(prev.existed);
    cursorDirExisted = Boolean(prev.cursorDirExisted);
    also = Array.isArray(prev.also) ? prev.also : [];
  } else {
    existed = previousText != null;
    cursorDirExisted = fs.existsSync(path.join(targetDir, ".cursor"));
  }
  const backup = existed ? userBytesBeforeWear(previousText) : null;
  // The first pre-wear copy stays. A later wear sees the repointed command
  // and cannot recover that stock delegate by stripping dist entries.
  if (backup != null) {
    if (!fs.existsSync(paths.backup)) writeFileIfChanged(paths.backup, backup);
  } else if (fs.existsSync(paths.backup)) fs.unlinkSync(paths.backup);
  const meta = { version: 1, existed, cursorDirExisted, also };
  writeFileIfChanged(paths.written, writtenBody);
  writeFileIfChanged(paths.meta, `${JSON.stringify(meta, null, 2)}\n`);
  return { paths, meta };
}

function saveWearState(paths, meta) {
  fs.mkdirSync(paths.dir, { recursive: true });
  writeFileIfChanged(paths.meta, `${JSON.stringify(meta, null, 2)}\n`);
}

/** git prints the physical path. Node's tmpdir is the /var symlink. Compare the same file. */
function realPath(p) {
  const abs = path.resolve(p);
  const missing = [];
  let cur = abs;
  while (cur && cur !== path.dirname(cur)) {
    try {
      return path.join(fs.realpathSync(cur), ...missing.reverse());
    } catch {
      missing.push(path.basename(cur));
      cur = path.dirname(cur);
    }
  }
  return abs;
}

function resolveGitToplevel(targetDir) {
  try {
    const top = execFileSync("git", ["rev-parse", "--show-toplevel"], {
      cwd: targetDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (!top) return null;
    const resolved = realPath(top);
    if (resolved === realPath(targetDir)) return null;
    return resolved;
  } catch {
    return null;
  }
}

function linkedWearRoots(targetDir) {
  const roots = [];
  const here = realPath(targetDir);
  const add = (root) => {
    if (!root) return;
    const resolved = realPath(root);
    if (resolved === here) return;
    if (roots.some((item) => realPath(item) === resolved)) return;
    roots.push(resolved);
  };
  add(resolveCursorWorkspaceRoot(targetDir));
  add(resolveGitToplevel(targetDir));
  roots.sort();
  return roots;
}

function removeDirIfEmpty(dir) {
  try {
    fs.rmdirSync(dir);
  } catch {
    // still holds user files
  }
}

function assertWearSnapshotReusable(resolvedTarget, hooksPath) {
  const paths = wearStatePaths(resolvedTarget);
  if (!fs.existsSync(paths.meta)) return;
  const current = fs.existsSync(hooksPath) ? fs.readFileSync(hooksPath) : null;
  const written = fs.existsSync(paths.written) ? fs.readFileSync(paths.written) : null;
  const same =
    (current == null && written == null) ||
    (current != null && written != null && current.equals(written));
  if (same) return;
  throw new Error(`cursor-wear: ${hooksPath} differs from the last wear; refusing to overwrite`);
}

/**
 * Merge the five shipped Cursor hooks into the target project's
 * `.cursor/hooks.json`. Writes only `targetDir`. A stock
 * `.cursor/hooks/<event>.sh` that only execs xray-cloud-hook.sh is repointed
 * at the installed dist runner. Any other command that already runs that
 * hook is left alone, so a custom script is not given a second copy.
 * A checkout whose package.json name is `0xray` is factory dogfood: this
 * function does not point its hooks at node_modules.
 * Pass `{ outerRoots: true }` to also write outer paths that are not that
 * factory checkout; each write is printed.
 * The snapshot is `<project>/.xray/state/cursor-hook-wear/` (gitignored, not packed).
 * An already-worn file is never stored as the pre-wear backup.
 * A second wear reuses the snapshot only when hooks.json still matches the last write.
 */
function wearCursorHooks(targetDir, packageRoot, log, opts) {
  const write = typeof log === "function" ? log : () => {};
  const options = opts || {};
  const resolvedTarget = path.resolve(targetDir);
  const settledPackage = settlePackageRoot(path.resolve(packageRoot), resolvedTarget);
  const resolvedPackage = launcherPinRoot(settledPackage, resolvedTarget);
  pinLauncherPackageRoot(resolvedPackage);
  try {
  if (classifyCursorWearGit(resolvedTarget) === "not-work-tree") {
    wearSuitSkippingCursorHooks(resolvedPackage, resolvedTarget, write);
    return;
  }
  assertCursorWearGit(resolvedTarget);
  if (isFactoryNamedCheckout(resolvedTarget) && resolvedPackage !== resolvedTarget) {
    write("cursor-bridge", "factory dogfood hooks left on src", "info", { target: resolvedTarget });
    return null;
  }
  if (options.suit !== false) {
    if (!installConsumerProjectFiles(resolvedPackage, resolvedTarget, write)) {
      syncSetupSkillsAndRootLinks(resolvedPackage, resolvedTarget);
    }
  }
  if (!isConsumerInstall(resolvedPackage, resolvedTarget) || !consumerDistHooksReady(resolvedPackage)) {
    return fastenCursorHooksAt(resolvedTarget, resolvedPackage, write);
  }

  const hooksPath = path.join(resolvedTarget, ".cursor", "hooks.json");
  assertWearSnapshotReusable(resolvedTarget, hooksPath);
  const xrayByEvent = installedCursorHookEntries(resolvedTarget, resolvedPackage);
  const originalText = fs.existsSync(hooksPath) ? fs.readFileSync(hooksPath, "utf8") : null;
  const body =
    originalText == null
      ? serializeHooksDoc(mergeInstalledCursorHooks(null, xrayByEvent))
      : renderWornHooks(originalText, hooksPath, xrayByEvent, resolvedTarget);
  const changed = originalText == null || body !== originalText;
  const statePaths = wearStatePaths(resolvedTarget);
  const alreadyWorn = textHasDistHookEntries(originalText || "");
  let snap = null;
  if (changed || alreadyWorn || fs.existsSync(statePaths.meta)) {
    snap = saveCursorWearSnapshot(resolvedTarget, originalText, body);
  }
  if (changed) {
    fs.mkdirSync(path.dirname(hooksPath), { recursive: true });
    writeFileIfChanged(hooksPath, body);
  } else if (!snap) {
    write("cursor-bridge", "hooks.json already runs these hooks", "info", { path: hooksPath });
  }

  if (options.outerRoots === true) {
    if (!snap) snap = saveCursorWearSnapshot(resolvedTarget, originalText, body);
    const linked = linkedWearRoots(resolvedTarget);
    const factoryRoots = linked.filter((extra) => isFactoryNamedCheckout(extra));
    snap.meta.also = linked.filter((extra) => !isFactoryNamedCheckout(extra));
    saveWearState(snap.paths, snap.meta);
    for (const extra of factoryRoots) {
      process.stdout.write(`cursor-wear: left factory dogfood hooks at ${extra}\n`);
    }
    for (const extra of snap.meta.also) {
      wearCursorHooks(extra, resolvedPackage, write, { outerRoots: false, suit: false });
      process.stdout.write(`cursor-wear: wrote outer hooks at ${extra}\n`);
    }
    saveWearState(snap.paths, snap.meta);
  }
  if (options.suit !== false && packageShipsConsumerSuit(resolvedPackage)) {
    fastenCursorHookScripts(resolvedTarget, resolvedPackage, write);
  }
  writeCursorProjectMcp(resolvedTarget, write);
  write("cursor-bridge", "hooks.json wired to installed dist", "info", { path: hooksPath });
  process.stdout.write("cursor-wear: wrote .cursor/hooks.json and .cursor/mcp.json\n");
  return hooksPath;
  } finally {
    pinLauncherPackageRoot("");
  }
}

/**
 * Restore `.cursor/hooks.json` from the project snapshot only when the file
 * still matches what wear wrote and the restored bytes match that snapshot.
 * A mismatch or a file that cannot be parsed leaves the snapshot in place.
 */
function unwearCursorHooks(targetDir, log) {
  const write = typeof log === "function" ? log : () => {};
  const resolvedTarget = path.resolve(targetDir);
  assertCursorWearGit(resolvedTarget);
  const paths = wearStatePaths(resolvedTarget);
  const cursor = path.join(resolvedTarget, ".cursor");
  const hooksPath = path.join(cursor, "hooks.json");
  if (!fs.existsSync(paths.meta)) {
    process.stderr.write(`cursor-wear: no snapshot at ${paths.dir}\n`);
    return false;
  }
  let meta;
  try {
    meta = JSON.parse(fs.readFileSync(paths.meta, "utf8"));
  } catch (err) {
    process.stderr.write(
      `cursor-wear: snapshot does not match the current file (${err.message}); snapshot kept\n`,
    );
    return false;
  }
  const current = fs.existsSync(hooksPath) ? fs.readFileSync(hooksPath) : null;
  const written = fs.existsSync(paths.written) ? fs.readFileSync(paths.written) : null;
  const matches =
    Boolean(current && written && current.equals(written)) || (current == null && written == null);
  if (!matches) {
    let detail = byteMismatch(written, current);
    if (current) {
      try {
        parseHooksText(current.toString("utf8"), hooksPath);
      } catch (err) {
        detail = `cannot be parsed (${err.message})`;
      }
    }
    process.stderr.write(`cursor-wear: ${hooksPath} ${detail}; snapshot kept\n`);
    return false;
  }
  if (meta.existed) {
    if (!fs.existsSync(paths.backup)) {
      process.stderr.write(`cursor-wear: ${hooksPath} backup missing; snapshot kept\n`);
      return false;
    }
    const backup = fs.readFileSync(paths.backup);
    fs.copyFileSync(paths.backup, hooksPath);
    if (!fs.readFileSync(hooksPath).equals(backup)) {
      process.stderr.write(
        `cursor-wear: ${hooksPath} restored bytes differ from the snapshot; snapshot kept\n`,
      );
      return false;
    }
  } else if (isGitTracked(resolvedTarget, ".cursor/hooks.json")) {
    process.stderr.write(`cursor-wear: ${hooksPath} is committed; refusing to delete it; snapshot kept\n`);
    return false;
  } else if (fs.existsSync(hooksPath)) {
    fs.unlinkSync(hooksPath);
  }
  const also = meta.also || [];
  fs.rmSync(paths.dir, { recursive: true, force: true });
  removeWearExcludeLine(resolvedTarget);
  const stateDir = path.join(resolvedTarget, ".xray", "state");
  removeDirIfEmpty(stateDir);
  removeDirIfEmpty(path.join(resolvedTarget, ".xray"));
  if (!meta.cursorDirExisted) removeDirIfEmpty(cursor);
  for (const extra of also) unwearCursorHooks(extra, write);
  write("cursor-bridge", "hooks.json restored", "info", { path: hooksPath });
  return true;
}

function installCursorBridge(targetDir, packageRoot, log) {
  const consumerDist = isConsumerInstall(packageRoot, targetDir) && consumerDistHooksReady(packageRoot);
  const dest = consumerDist
    ? wearCursorHooks(targetDir, packageRoot, log)
    : fastenCursorHooksAt(targetDir, packageRoot, log);
  if (!consumerDist) {
    const workspace = resolveCursorWorkspaceRoot(targetDir);
    if (workspace && path.resolve(workspace) !== path.resolve(targetDir)) {
      fastenCursorHooksAt(workspace, packageRoot, log);
    }
  }
  reloadCursorHostHooks(log);
  return dest;
}

function installGitHooks(packageRoot, log, cwd) {
  const installHooks = path.join(packageRoot, "scripts", "hooks", "install-hooks.cjs");
  if (!fs.existsSync(installHooks)) return false;
  try {
    execFileSync(process.execPath, [installHooks], { stdio: "pipe", cwd: cwd || process.cwd() });
    log("hooks", "pre-commit hook installed", "info");
    return true;
  } catch {
    return false;
  }
}

function assertSetupGit(targetDir) {
  assertCursorWearGit(targetDir);
  let top = "";
  try {
    top = execFileSync("git", ["rev-parse", "--show-toplevel"], {
      cwd: targetDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    throw new Error("cursor-wear: not a git work tree");
  }
  if (realPath(top) !== realPath(targetDir)) {
    throw new Error("setup: work tree points elsewhere");
  }
}

function setupProjectBridges(opts) {
  const packageRoot = path.resolve(opts.packageRoot);
  const targetDir = path.resolve(opts.targetDir);
  const log =
    typeof opts.log === "function"
      ? opts.log
      : () => {
          /* noop */
        };
  if (classifyCursorWearGit(targetDir) === "not-work-tree") {
    wearSuitSkippingCursorHooks(packageRoot, targetDir, log);
    return { gitHooks: opts.gitHooks === true ? "skipped" : "off", reason: "not a git checkout" };
  }
  assertSetupGit(targetDir);
  if (!installConsumerProjectFiles(packageRoot, targetDir, log)) {
    syncSetupSkillsAndRootLinks(packageRoot, targetDir);
    deployProjectMcpJson(targetDir, log);
    installOpencodeBridge(targetDir, packageRoot, log);
    installGrokBridge(targetDir, packageRoot, log);
    installHermesBridge(targetDir, packageRoot, log);
    installOpenclawBridge(targetDir, packageRoot, log);
  }
  if (opts.gitHooks !== true) return { gitHooks: "off" };
  const installed = installGitHooks(packageRoot, log, targetDir);
  return installed
    ? { gitHooks: "installed" }
    : { gitHooks: "skipped", reason: "hook install failed" };
}

/**
 * Framework dogfood: do not deploy consumer copies over the package,
 * but keep Grok discovery hooks hot and enable Repertoire when it resolves.
 */
function materializeDogfoodFeatures(packageRoot, log) {
  const featuresPath = path.join(packageRoot, ".xray", "features.json");
  if (!fs.existsSync(featuresPath)) {
    const shipped = resolveXrayConfigSource(packageRoot, "features.json");
    fs.mkdirSync(path.dirname(featuresPath), { recursive: true });
    if (shipped && path.resolve(shipped) !== path.resolve(featuresPath)) {
      fs.copyFileSync(shipped, featuresPath);
      log("grok-dogfood", "features.json materialized from shipped template", "info");
    } else {
      writeJsonFile(featuresPath, { memory_routing: { enabled: false, provider: "null" } });
      log("grok-dogfood", "features.json materialized default-off", "info");
    }
  }
  applyResolvedMemoryRouting(featuresPath, packageRoot);
  const stateDir = path.join(packageRoot, ".xray", "state", "repertoire");
  fs.mkdirSync(path.join(stateDir, "feedback"), { recursive: true });
  const signalsPath = path.join(stateDir, "curated_signals.json");
  if (!fs.existsSync(signalsPath)) {
    const candidates = [
      path.join(packageRoot, "vendor", "@0xray", "repertoire", "data", "curated_signals.json"),
      path.join(packageRoot, "..", "repertoire", "data", "curated_signals.json"),
    ];
    const src = candidates.find((candidate) => fs.existsSync(candidate));
    if (src) fs.copyFileSync(src, signalsPath);
    else {
      // CuratedSignalsManager.load() reads document.signals, not a bare array.
      writeJsonFile(signalsPath, {
        description: "Curated high-signal primitives for Repertoire",
        schema_version: "1.1",
        signals: [],
      });
    }
    log("grok-dogfood", "repertoire signals materialized", "info");
  }
  const inferenceState = path.join(stateDir, "inference-state.json");
  if (!fs.existsSync(inferenceState)) writeJsonFile(inferenceState, {});
}

function installFrameworkDogfoodWear(packageRoot, log) {
  materializeDogfoodFeatures(packageRoot, log);

  installCursorBridge(packageRoot, packageRoot, log);

  const sourceDir = findGrokPluginSource(packageRoot);
  const pluginDest = path.join(packageRoot, ".grok", "plugins", "0xray");
  if (!sourceDir) {
    log("grok-dogfood", "skipped", "warn", { reason: "grok plugin source missing" });
    return;
  }
  const hooksJson = path.join(pluginDest, "hooks", "hooks.json");
  if (!fs.existsSync(hooksJson)) {
    copyPluginDir(sourceDir, pluginDest);
  }
  patchGrokHooks(pluginDest, packageRoot, packageRoot, log, "grok-dogfood");
}

/**
 * Install 4 chat bridges plus Cursor project hooks for a consumer project.
 * @param {{ targetDir: string, packageRoot: string, log?: Function }} opts
 */
function installAllBridges(opts) {
  const targetDir = path.resolve(opts.targetDir);
  const settled = settlePackageRoot(path.resolve(opts.packageRoot), targetDir);
  const packageRoot = launcherPinRoot(settled, targetDir);
  pinLauncherPackageRoot(packageRoot);
  const logFn = opts.log;
  const log =
    logFn ||
    ((_component, _action, _status, _details) => {
      /* noop */
    });
  try {
  wearVendoredRepertoire(packageRoot, targetDir, log);

  if (!isConsumerInstall(packageRoot, targetDir)) {
    log("install-bridges", "framework dogfood wear", "info");
    installFrameworkDogfoodWear(packageRoot, log);
    return;
  }

  log("install-bridges", "starting 4-platform + cursor wear", "info");

  deployXrayConfig(targetDir, packageRoot, log);
  deployProjectMcpJson(targetDir, log);
  mergeOpencodeJson(targetDir, packageRoot, log);
  installOpencodeBridge(targetDir, packageRoot, log);
  installGrokBridge(targetDir, packageRoot, log);
  installHermesBridge(targetDir, packageRoot, log);
  installOpenclawBridge(targetDir, packageRoot, log);
  installCursorBridge(targetDir, packageRoot, log);

  log("install-bridges", "4-platform + cursor wear complete", "success");
  } finally {
    pinLauncherPackageRoot("");
    try { stampInboxWake(); } catch { /* a wake file must not fail wear */ }
  }
}

function stampInboxWake() {
  const name = String(process.env.XRAY_SEAT || "arch1").trim();
  if (!/^[a-z0-9-]{2,16}$/.test(name)) return;
  const home = process.env.HOME || "";
  if (!home) return;
  const dir = path.join(home, ".burst", "inbox-wake");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), `wear-${Date.now().toString(36)}\n`, { mode: 0o600 });
}

module.exports = {
  installAllBridges,
  installGrokBridge,
  installHermesBridge,
  resetWearIo,
  readWearIo,
  resolveGrokPluginDests,
  resolveConsumerTargetDir,
  isInstallPrefixTarget,
  syncBuiltinSkills,
  isConsumerInstall,
  deployXrayConfig,
  deployXrayConfigFile,
  resolveXrayConfigSource,
  XRAY_CONFIG_FILES,
  MERGE_CONFIG_FILES,
  patchGrokHooks,
  grokHookShellCommand,
  settlePackageRoot,
  scrubEphemeralMachineGrokPins,
  retargetHomeGrokHooks,
  writeGrokDiscoveredHooks,
  isEphemeralInstallRoot,
  isIsolatedHome,
  installFrameworkDogfoodWear,
  wearVendoredRepertoire,
  installCursorBridge,
  mergeOpencodeJson,
  copyOpencodePlugin,
  parseExecDaemonCmdline,
  reloadCursorHostHooks,
  resolveCursorHooksTemplate,
  resolveCursorWorkspaceRoot,
  fastenCursorHooksAt,
  resolveCursorHookScriptDir,
  fastenCursorHookScripts,
  mergeCloudSafeCursorHooks,
  isEnvAssignmentCursorCommand,
  CURSOR_HOOK_SCRIPTS,
  CURSOR_HOOK_EVENTS,
  CLOUD_SAFE_CURSOR_HOOKS,
  wearCursorHooks,
  unwearCursorHooks,
  setupProjectBridges,
  mergeInstalledCursorHooks,
  isXrayHookCommand,
  installedHookCommand,
  consumerDistHooksReady,
};

if (require.main === module) {
  if (process.argv[2] !== "setup") {
    process.stderr.write("setup: unknown command\n");
    process.exit(1);
  }
  const gitHooks = process.argv.includes("--git-hooks");
  try {
    const result = setupProjectBridges({
      packageRoot: path.resolve(__dirname, "..", ".."),
      targetDir: path.resolve(process.cwd()),
      gitHooks,
      log: () => {},
    });
    if (result && result.gitHooks === "installed") {
      process.stdout.write("setup: wrote .mcp.json, chat bridges, and git hooks\n");
    } else if (result && result.gitHooks === "skipped") {
      const reason = result.reason ? ` because ${result.reason}` : "";
      process.stdout.write(`setup: wrote .mcp.json and chat bridges; git hooks skipped${reason}\n`);
    } else {
      process.stdout.write("setup: wrote .mcp.json and chat bridges\n");
    }
  } catch (err) {
    process.stderr.write(`${err && err.message ? err.message : err}\n`);
    process.exit(1);
  }
}