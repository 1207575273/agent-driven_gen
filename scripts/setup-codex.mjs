#!/usr/bin/env node
// 建立 .codex 下指向 .claude 同名内容的链接, 保证两侧配置单一来源(当前: .codex/skills -> ../.claude/skills)。
//
// 用法: node scripts/setup-codex.mjs   (或 pnpm setup:codex)
//
// 跨平台行为:
//   - macOS / Linux          : 原生符号链接(相对路径, 仓库移动不断)
//   - Windows + 开发者模式    : 原生符号链接(相对路径, 仓库移动不断)
//   - Windows + 未开开发者模式: 自动降级 junction(无需任何权限; 但为绝对路径, 仓库移动后重跑本脚本)
//
// 幂等: 已正确的链接直接跳过; 旧实体目录(去重前的副本)或文本降级文件(Windows 无符号链接支持时
// git 检出的产物)会被替换为链接。

import { lstatSync, readlinkSync, rmSync, statSync, symlinkSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const IS_WINDOWS = process.platform === "win32";

// [链接相对路径, 目标(相对链接所在目录)]。以后 .codex 还有要单一来源的目录, 往这里加一行。
const LINKS = [[".codex/skills", "../.claude/skills"]];

/** 归一化链接目标, 便于比较(统一正斜杠、去掉尾部斜杠)。 */
function normalizeTarget(value) {
  return value.replace(/\\/g, "/").replace(/\/+$/, "");
}

/** 确保一个链接存在且指向正确目标; 返回是否成功。 */
function ensureLink([relLink, relTarget]) {
  const linkPath = path.join(ROOT, relLink);
  const sourceAbs = path.resolve(path.dirname(linkPath), relTarget);

  if (!statSync(sourceAbs, { throwIfNoEntry: false })?.isDirectory()) {
    console.error(`[FAIL] 源目录不存在: ${sourceAbs}`);
    return false;
  }

  const st = lstatSync(linkPath, { throwIfNoEntry: false });
  if (st?.isSymbolicLink()) {
    let current = "";
    try {
      current = readlinkSync(linkPath);
    } catch {
      current = ""; // 读取失败按损坏处理, 走重建
    }
    if (normalizeTarget(current) === normalizeTarget(relTarget)) {
      console.log(`[SKIP] ${relLink} -> ${relTarget} 链接已就绪`);
      return true;
    }
    console.log(`[INFO] ${relLink} 现指向 ${current}, 重建为 ${relTarget}`);
    rmSync(linkPath, { recursive: true, force: true });
  } else if (st) {
    const kind = st.isDirectory() ? "实体目录(旧副本)" : "普通文件(git 降级产物)";
    console.log(`[WARN] ${relLink} 是${kind}, 替换为链接`);
    rmSync(linkPath, { recursive: true, force: true });
  }

  try {
    symlinkSync(relTarget, linkPath, "dir");
    console.log(`[PASS] ${relLink} -> ${relTarget} 符号链接已创建`);
  } catch (err) {
    if (!IS_WINDOWS || err.code !== "EPERM") {
      console.error(`[FAIL] ${relLink} 创建失败: ${err.message}`);
      return false;
    }
    // Windows 未开开发者模式: 无符号链接权限, 降级 junction(junction 目标须绝对路径)
    try {
      symlinkSync(sourceAbs, linkPath, "junction");
      console.log(`[PASS] ${relLink} -> ${sourceAbs} junction 已创建(未开开发者模式的降级方案)`);
      console.log(`[WARN] junction 是绝对路径且 git 会当成普通目录: 请勿提交 ${relLink};`);
      console.log(`[WARN] 建议开启 Windows 开发人员模式(设置 -> 隐私和安全性 -> 开发人员选项)后重跑本脚本换成真符号链接`);
    } catch (errJunction) {
      console.error(`[FAIL] ${relLink} 创建失败: ${errJunction.message}`);
      return false;
    }
  }

  return statSync(linkPath, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

const results = LINKS.map(ensureLink);
if (results.every(Boolean)) {
  console.log("[PASS] .codex 链接全部就绪");
} else {
  process.exitCode = 1;
}
