import { readdirSync, readFileSync, statSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';

function listFiles(root, current = root, files = new Map()) {
  for (const entry of readdirSync(current).sort()) {
    const path = resolve(current, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) listFiles(root, path, files);
    else if (stat.isFile()) files.set(relative(root, path).split(sep).join('/'), readFileSync(path));
  }
  return files;
}

export function parseRequirementBlocks(source) {
  const blocks = new Map();
  const text = String(source || '');
  const matches = [...text.matchAll(/^###\s+Requirement:\s*(.+)$/gim)];
  matches.forEach((match, index) => {
    const start = match.index;
    const end = index + 1 < matches.length ? matches[index + 1].index : text.length;
    blocks.set(match[1].trim(), text.slice(start, end).trim());
  });
  return blocks;
}

const blockBody = (block) => String(block || '').replace(/^###\s+Requirement:.*$/im, '').trim();

function compareRequirements(before, after) {
  const oldBlocks = parseRequirementBlocks(before);
  const newBlocks = parseRequirementBlocks(after);
  const results = [];
  const removed = [];
  const added = [];
  for (const [title, block] of oldBlocks) {
    if (!newBlocks.has(title)) removed.push([title, block]);
    else if (block !== newBlocks.get(title)) results.push({ operation: 'MODIFIED', title, before: block, after: newBlocks.get(title) });
  }
  for (const [title, block] of newBlocks) if (!oldBlocks.has(title)) added.push([title, block]);
  const renamedOld = new Set();
  const renamedNew = new Set();
  for (const [oldTitle, oldBlock] of removed) {
    const match = added.find(([newTitle, newBlock]) => !renamedNew.has(newTitle) && blockBody(oldBlock) === blockBody(newBlock));
    if (match) {
      results.push({ operation: 'RENAMED', title: oldTitle, to: match[0], before: oldBlock, after: match[1] });
      renamedOld.add(oldTitle);
      renamedNew.add(match[0]);
    }
  }
  for (const [title, block] of removed) if (!renamedOld.has(title)) results.push({ operation: 'REMOVED', title, before: block, after: null });
  for (const [title, block] of added) if (!renamedNew.has(title)) results.push({ operation: 'ADDED', title, before: null, after: block });
  return results;
}

export function comparePreviewDirectories(projectDir, sandboxDirectory) {
  const beforeFiles = listFiles(resolve(projectDir), resolve(projectDir, 'openspec'));
  const afterFiles = listFiles(resolve(sandboxDirectory), resolve(sandboxDirectory, 'openspec'));
  const paths = [...new Set([...beforeFiles.keys(), ...afterFiles.keys()])].sort();
  const files = [];
  const specs = [];
  for (const path of paths) {
    const beforeBuffer = beforeFiles.get(path);
    const afterBuffer = afterFiles.get(path);
    let status = null;
    if (!beforeBuffer) status = path.startsWith('openspec/changes/archive/') ? 'archived' : 'created';
    else if (!afterBuffer) status = 'deleted';
    else if (!beforeBuffer.equals(afterBuffer)) status = 'modified';
    if (!status) continue;
    files.push({ path, status });
    const match = path.match(/^openspec\/specs\/(.+)\/spec\.md$/);
    if (!match) continue;
    const before = beforeBuffer?.toString('utf8') ?? null;
    const after = afterBuffer?.toString('utf8') ?? null;
    specs.push({
      cap: match[1],
      path,
      status,
      before,
      after,
      requirements: compareRequirements(before, after),
    });
  }
  return { files, specs };
}
