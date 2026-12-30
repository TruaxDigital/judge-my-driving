#!/usr/bin/env node
// Blocks agent edits to protected files, commits and pushes to main, and force pushes.
// Files listed in .claude/main-allowed-paths.txt (if it exists) may still go to main.
// A guard rail against mistakes, not a security boundary.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8')); } catch { process.exit(0); }
const tool = input.tool_name || '';
const ti = input.tool_input || {};
const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const block = (msg) => { process.stderr.write(msg + '\n'); process.exit(2); };
const readList = (name) => {
  try {
    return fs.readFileSync(path.join(root, '.claude', name), 'utf8')
      .split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith('#'));
  } catch { return []; }
};

if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
  const target = path.resolve(root, ti.file_path || ti.notebook_path || '');
  for (const rel of readList('protected-files.txt')) {
    if (target === path.resolve(root, rel)) {
      block(rel + ' is protected. Propose the change in chat and let the owner edit it.');
    }
  }
}

if (tool === 'Bash') {
  const isMain = (b) => b === 'main' || b === 'master';
  const allowed = readList('main-allowed-paths.txt');
  const onlyAllowed = (files) => files.length > 0 && files.every((f) =>
    allowed.some((a) => (a.endsWith('/') ? f.startsWith(a)
      : new RegExp('^' + a.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '$').test(f))));

  // Drop heredoc bodies and commit messages so their text is not read as commands.
  const cmd = String(ti.command || '')
    .replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2(?=\s|\)|$)/g, ' ')
    .replace(/(\s-[a-zA-Z]*m|\s--message)[\s=]*("(?:\\.|[^"\\])*"|'[^']*')/g, '$1 MSG');

  let cwd = input.cwd || root;
  let pending = []; // files this command stages or commits before it pushes
  let branch = null;
  const git = (...args) => {
    try { return execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch { return ''; }
  };
  const lines = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean);
  const current = () => branch || git('symbolic-ref', '--short', '-q', 'HEAD').trim();

  for (const part of cmd.split(/&&|\|\||[;|\n]/)) {
    const words = (part.match(/"[^"]*"|'[^']*'|[^\s"']+/g) || []).map((w) => w.replace(/^["'(]+|["')]+$/g, ''));
    if (words[0] === 'cd' && words[1]) { cwd = path.resolve(cwd, words[1]); branch = null; continue; }
    const g = words.indexOf('git');
    if (g < 0) continue;
    let i = g + 1;
    while (words[i] === '-C' || words[i] === '-c') {
      if (words[i] === '-C') cwd = path.resolve(cwd, words[i + 1] || '.');
      i += 2;
    }
    const sub = words[i];
    const args = words.slice(i + 1);
    const names = args.filter((a) => a && !a.startsWith('-'));

    if (sub === 'checkout' || sub === 'switch') {
      const make = args.findIndex((a) => ['-b', '-B', '-c', '-C'].includes(a));
      if (make >= 0) branch = args[make + 1];
      else if (names.length === 1 && !args.includes('--') && git('rev-parse', '--verify', '-q', 'refs/heads/' + names[0])) branch = names[0];
    }

    if (sub === 'add') {
      const everything = args.some((a) => ['-A', '--all', '-u', '.'].includes(a));
      const status = git('status', '--porcelain', '-uall', '--', ...(everything ? [] : names));
      pending.push(...status.split('\n').filter(Boolean).map((l) => l.slice(3).split(' -> ').pop().replace(/^"|"$/g, '')));
    }

    if (sub === 'commit') {
      pending.push(...lines(git('diff', '--cached', '--name-only')));
      if (args.some((a) => a === '--all' || /^-[a-zA-Z]*a/.test(a))) pending.push(...lines(git('diff', '--name-only')));
      if (isMain(current()) && !onlyAllowed(pending)) {
        block('Committing to main is blocked. Create a branch first.');
      }
    }

    if (sub === 'push') {
      if (args.some((a) => a.startsWith('--force') || /^-[a-zA-Z]*f/.test(a)) || names.some((a) => a.startsWith('+'))) {
        block('Force push is blocked. Ask the owner.');
      }
      if (args.includes('--all') || args.includes('--mirror')) block('Pushing every branch is blocked. Push one branch by name.');
      const refs = names.slice(1);
      const toMain = (refs.length ? refs : ['HEAD']).filter((r) => {
        const dest = r.split(':').pop().replace(/^refs\/heads\//, '');
        return isMain(dest === 'HEAD' ? current() : dest);
      });
      for (const r of toMain) {
        const src = r.includes(':') ? r.split(':')[0] : r;
        const out = src ? lines(git('diff', '--name-only', 'origin/main...' + src)) : [];
        if (!src || !onlyAllowed([...out, ...pending])) {
          block('Pushing to main is blocked. Push a branch and open a pull request.');
        }
      }
    }
  }
}
process.exit(0);
