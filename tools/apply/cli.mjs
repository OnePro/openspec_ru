#!/usr/bin/env node
// CLI патчера openspec-ru.
// Использование:
//   openspec-ru apply [targetDir] [--scope auto|global|project|all] [--dry-run]
//   openspec-ru update [targetDir] [--scope ...] [--force]
//   openspec-ru init [аргументы openspec init...]
//   openspec-ru start web [targetDir] [--port <port>] [--no-open] [--detach|-d]
//   openspec-ru stop web [targetDir]
//   node tools/apply/cli.mjs apply [targetDir] [--dry-run]
//   node tools/apply/ apply [targetDir] [--dry-run]

import { existsSync, realpathSync } from 'node:fs';
import os from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import {
  VALID_SCOPES,
  applyRuPatch,
  detectInstalledOpenspecVersion,
  detectLegacyV1Artifacts,
  inspectSkillEdits,
  installGlobalCliShim,
  majorVersion,
  pullLatestRuntimeFromGithub,
  readBundleMeta,
  spawnOpenspec,
} from './index.mjs';
import { startDetachedWebServer, startWebServer, stopWebServer } from '../web/server.mjs';

const WEB_COMMANDS = new Set(['start', 'stop', 'ui']);

export function formatHelp(meta) {
  const tag = meta?.upstream?.tag ?? 'v2.4.2';
  return [
    `openspec-ru — патчер русскоязычных AI-артефактов OpenSpec v2 (бандл ${tag})`,
    '',
    'Использование:',
    '  openspec-ru init [аргументы openspec init...]',
    '  openspec-ru update [каталог-проекта] [опции]',
    '  openspec-ru apply [каталог-проекта] [опции]',
    '  npx --yes github:OnePro/openspec_ru#main update',
    '',
    'Команды:',
    '  init [...]        Выполнить openspec init (только если в папке инициализирован Git) и сразу накатить RU-патч',
    '  update [каталог]  Безопасно выполнить openspec update (с проверкой ручных правок скиллов) и поверх применить RU-бандл',
    '  apply [каталог]   Перевести установленные OpenSpec-скиллы (глобальные и проектные, включая openspec/references),',
    '                    схемы openspec/schemas и контекст openspec/config.yaml на русский',
    '  start web [каталог] [--port 3000] [--no-open] [--detach|-d]',
    '                    Запустить веб-панель изменений и спецификаций (алиас: ui)',
    '  stop web [каталог]',
    '                    Остановить веб-панель, запущенную для этого репозитория (алиас: ui --stop)',
    '',
    'Опции:',
    '  --scope <область> auto (по умолчанию) | global | project | all.',
    '                    global — только ~/.agents/skills и глобальные каталоги агентов (Git не нужен);',
    '                    project — только проектные скиллы и openspec/ проекта (нужен Git);',
    '                    auto — учитывает skillsScope из openspec/config.yaml',
    '  --home <каталог>  Домашний каталог вместо системного (для тестов и изолированных сред)',
    '  --allow-version-mismatch',
    '                    Применить бандл при расхождении мажорных версий CLI openspec и бандла',
    '  -n, --dry-run     Показать, какие файлы были бы обновлены, без записи на диск',
    '  -f, --force       Для update: не останавливаться на ручных правках скиллов и передать --force в openspec update',
    '  --port <порт>     Порт веб-панели (по умолчанию 3000, при занятости — до 3015)',
    '  --no-open         Не открывать браузер при запуске веб-панели',
    '  -d, --detach      Запустить веб-панель в фоне и сразу вернуть управление (для start web)',
    '  --stop            Остановить веб-панель (для команды ui)',
    '  -v, --version     Вывести версию бандла',
    '  -h, --help        Показать эту справку',
    '',
    'Команда update без --force проверяет SHA-256 файлов скиллов: если все они совпадают с EN/RU-отпечатками бандла',
    'или прошлым RU-патчем, openspec update --force запускается автоматически; при ручных правках команда',
    'останавливается со списком файлов.',
  ].join('\n');
}

/**
 * Разбор общих флагов apply/update. Возвращает { error } или параметры.
 * `passthrough: true` — неизвестные аргументы (кроме наших флагов) возвращаются в `rest` (для init).
 */
function parseCommonFlags(args, { passthrough = false } = {}) {
  const out = { dryRun: false, force: false, scope: 'auto', home: undefined, allowVersionMismatch: false, positionals: [], rest: [] };
  const valueFlags = (flag) => ['--scope', '--home'].includes(flag);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const eq = arg.startsWith('--') ? arg.indexOf('=') : -1;
    const flag = eq === -1 ? arg : arg.slice(0, eq);
    if (!passthrough && (arg === '--dry-run' || arg === '-n')) {
      out.dryRun = true;
    } else if (!passthrough && (arg === '--force' || arg === '-f')) {
      out.force = true;
    } else if (arg === '--allow-version-mismatch') {
      out.allowVersionMismatch = true;
    } else if (valueFlags(flag) && !(passthrough && flag === '--scope')) {
      const value = eq === -1 ? args[++i] : arg.slice(eq + 1);
      if (value === undefined || value === '' || value.startsWith('-')) {
        return { error: `Для ${flag} не указано значение.` };
      }
      if (flag === '--scope') out.scope = value;
      else out.home = resolve(value === '~' ? os.homedir() : value.startsWith('~/') ? join(os.homedir(), value.slice(2)) : value);
    } else if (passthrough) {
      out.rest.push(arg);
    } else if (arg.startsWith('-')) {
      return { error: `Неизвестный флаг: ${arg}`, unknownFlag: true };
    } else {
      out.positionals.push(arg);
    }
  }
  if (!VALID_SCOPES.includes(out.scope)) {
    return { error: `Некорректная область --scope: «${out.scope}». Допустимые значения: ${VALID_SCOPES.join(', ')}.` };
  }
  return out;
}

function mismatchMessage(installed, bundleVersion) {
  return (
    `Несовместимые мажорные версии: установлен OpenSpec CLI ${installed}, а бандл собран для ${bundleVersion}. ` +
    'Обновите CLI («openspec update») либо для OpenSpec 1.x используйте «npx github:OnePro/openspec_ru#v1.16.0». ' +
    'Чтобы продолжить, добавьте --allow-version-mismatch.\n'
  );
}

/** Если --home задан явно, upstream-CLI должен видеть тот же домашний каталог, что и патчер. */
function spawnEnv(home) {
  return home ? { env: { ...process.env, HOME: home, USERPROFILE: home } } : {};
}

/**
 * Команды `start web`, `stop web` и `ui`. Возвращает Promise с кодом выхода;
 * для `start web` промис завершается после остановки сервера.
 */
async function runWebCommand(argv, io) {
  const command = argv[0];
  let stop = command === 'stop';
  let openBrowser = true;
  let detach = false;
  let port;
  const positionals = [];

  const args = argv.slice(1);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--no-open') {
      openBrowser = false;
    } else if (arg === '--detach' || arg === '-d') {
      detach = true;
    } else if (arg === '--stop') {
      stop = true;
    } else if (arg === '--port' || arg.startsWith('--port=')) {
      const raw = arg === '--port' ? args[++i] : arg.slice('--port='.length);
      port = Number(raw);
      if (!Number.isInteger(port) || port < 0 || port > 65535 || raw === undefined || raw === '') {
        io.stderr.write(`Некорректный порт: ${raw ?? '(не указан)'}\n`);
        return 1;
      }
    } else if (arg.startsWith('-')) {
      io.stderr.write(`Неизвестный флаг: ${arg}\n`);
      return 1;
    } else {
      positionals.push(arg);
    }
  }

  if (command !== 'ui') {
    if (positionals[0] !== 'web') {
      io.stderr.write(`Укажите подкоманду: openspec-ru ${command} web\n`);
      return 1;
    }
    positionals.shift();
  }

  const targetDir = resolve(positionals[0] ?? process.cwd());

  if (stop) {
    const result = await stopWebServer(targetDir);
    (result.ok ? io.stdout : io.stderr).write(`${result.message}\n`);
    return result.exitCode;
  }

  if (detach) {
    let res;
    try {
      res = await startDetachedWebServer(targetDir, { port, openBrowser });
    } catch (err) {
      io.stderr.write(`${err.message}\n`);
      return err.exitCode ?? 1;
    }
    io.stdout.write(`OpenSpec RU UI запущен в фоне: ${res.url} (PID ${res.pid})\nОстановка: openspec-ru stop web\n`);
    return 0;
  }

  let web;
  try {
    web = await startWebServer(targetDir, { port, openBrowser });
  } catch (err) {
    io.stderr.write(`${err.message}\n`);
    return err.exitCode ?? 1;
  }

  io.stdout.write(`OpenSpec RU UI запущен: ${web.url}\n`);
  io.stdout.write('Остановка: Ctrl+C, кнопка в интерфейсе или команда openspec-ru stop web\n');

  return new Promise((resolveRun) => {
    const onSignal = () => {
      void web.close();
    };
    process.on('SIGINT', onSignal);
    process.on('SIGTERM', onSignal);
    web.server.once('close', () => {
      process.off('SIGINT', onSignal);
      process.off('SIGTERM', onSignal);
      resolveRun(0);
    });
  });
}

export function runCli(argv = process.argv.slice(2), io = { stdout: process.stdout, stderr: process.stderr }) {
  let meta = null;
  try {
    meta = readBundleMeta();
  } catch {
    // Метаданные могут отсутствовать только при повреждённом бандле
  }

  // Для `init` флаги -h/-v принадлежат `openspec init`; перехватываем их только на верхнем уровне
  const forwardsFlags = argv[0] === 'init';
  const hasFlag = (...flags) => flags.includes(argv[0]) || (!forwardsFlags && flags.some((f) => argv.includes(f)));

  if (hasFlag('--help', '-h')) {
    io.stdout.write(`${formatHelp(meta)}\n`);
    return 0;
  }

  if (hasFlag('--version', '-v')) {
    const tag = meta?.upstream?.tag ?? 'unknown';
    const ver = meta?.openspecVersion ?? 'unknown';
    io.stdout.write(`openspec-ru (бандл ${tag}, OpenSpec ${ver})\n`);
    return 0;
  }

  if (WEB_COMMANDS.has(argv[0])) {
    return runWebCommand(argv, io);
  }

  if (argv[0] === 'init') {
    // --scope уходит в openspec init как есть; --home и --allow-version-mismatch — только наши
    const parsed = parseCommonFlags(argv.slice(1), { passthrough: true });
    if (parsed.error) {
      io.stderr.write(`${parsed.error}\n`);
      return 1;
    }
    const initArgs = parsed.rest;
    const valueFlagsOfInit = new Set(['--tools', '--language', '--profile', '--scope']);
    const nonFlagArgs = initArgs.filter((a, i) => !a.startsWith('-') && !valueFlagsOfInit.has(initArgs[i - 1]));
    const targetDir = nonFlagArgs[0] ? resolve(nonFlagArgs[0]) : process.cwd();
    if (!existsSync(resolve(targetDir, '.git'))) {
      io.stderr.write(
        'В каталоге не инициализирован Git (.git не найден). Выполнение «openspec init» заблокировано — сначала выполните «git init» в корне проекта.\n',
      );
      return 1;
    }
    const installedVersion = detectInstalledOpenspecVersion();
    const installedMajor = majorVersion(installedVersion);
    const bundleMajor = majorVersion(meta?.openspecVersion);
    if (!parsed.allowVersionMismatch && installedMajor !== null && bundleMajor !== null && installedMajor !== bundleMajor) {
      io.stderr.write(mismatchMessage(installedVersion, meta.openspecVersion));
      return 1;
    }
    const initRes = spawnOpenspec(['init', ...initArgs], {
      cwd: targetDir,
      stdio: 'inherit',
      ...spawnEnv(parsed.home),
    });
    if (initRes.status !== 0) {
      return initRes.status ?? 1;
    }
    const patchRes = applyRuPatch(targetDir, {
      dryRun: false,
      scope: 'auto',
      allowVersionMismatch: parsed.allowVersionMismatch,
      ...(parsed.home ? { homeDir: parsed.home } : {}),
    });
    if (patchRes.ok) {
      if (!parsed.home) installGlobalCliShim();
      io.stdout.write(`${patchRes.report}\n`);
    } else {
      io.stderr.write(`${patchRes.report}\n`);
    }
    return patchRes.exitCode;
  }

  if (argv[0] === 'update') {
    const parsed = parseCommonFlags(argv.slice(1));
    if (parsed.error) {
      io.stderr.write(`${parsed.error}${parsed.unknownFlag ? `\n\n${formatHelp(meta)}` : ''}\n`);
      return 1;
    }
    const { dryRun, force, scope, home, allowVersionMismatch } = parsed;
    const homeDir = home ?? os.homedir();
    const targetDir = parsed.positionals[0] ? resolve(parsed.positionals[0]) : process.cwd();
    if (scope !== 'global') {
      if (!existsSync(resolve(targetDir, '.git'))) {
        io.stderr.write(
          'В каталоге не инициализирован Git (.git не найден). Обновление заблокировано — запускайте команду только в корне Git-репозитория (или используйте --scope global).\n',
        );
        return 1;
      }
      if (!existsSync(resolve(targetDir, 'openspec'))) {
        io.stderr.write(
          'В проекте не найден каталог openspec/. Сначала выполните «npx github:OnePro/openspec_ru init».\n',
        );
        return 1;
      }
    }
    // Сначала выбираем актуальный бандл (свежий runtime той же мажорной версии), потом ничего не трогаем без проверок
    let bundleDir;
    let sourceRoot;
    let activeMeta = meta;
    if (!dryRun && process.env.OPENSPEC_RU_OFFLINE !== '1') {
      const pulled = pullLatestRuntimeFromGithub({ homeDir, expectedMajor: majorVersion(meta?.openspecVersion) });
      if (pulled.updated && pulled.bundleDir) {
        try {
          activeMeta = readBundleMeta(pulled.bundleDir);
          bundleDir = pulled.bundleDir;
          sourceRoot = pulled.runtimeDir;
        } catch {
          activeMeta = meta;
        }
      } else if (pulled.reason === 'major-mismatch') {
        io.stderr.write(
          'Предупреждение: на GitHub опубликован бандл другой мажорной версии OpenSpec; используется локальный бандл.\n',
        );
      }
    }
    const installedVersion = dryRun ? null : detectInstalledOpenspecVersion();
    if (installedVersion) {
      const installedMajor = majorVersion(installedVersion);
      const expectedMajor = majorVersion(activeMeta?.openspecVersion);
      if (!allowVersionMismatch && installedMajor !== null && expectedMajor !== null && installedMajor !== expectedMajor) {
        io.stderr.write(mismatchMessage(installedVersion, activeMeta.openspecVersion));
        return 1;
      }
      if (!force) {
        // `openspec update` сам выбирает project/global, поэтому проверяем всегда обе области
        const edits = inspectSkillEdits({ targetDir, scope: 'all', homeDir, ...(bundleDir ? { bundleDir } : {}) });
        const legacy = detectLegacyV1Artifacts(targetDir, activeMeta, { homeDir });
        if (!edits.clean || legacy.length > 0) {
          const lines = [];
          if (!edits.clean) {
            lines.push(
              'Обнаружены ручные правки в установленных файлах скиллов OpenSpec. «openspec update --force» перезапишет их:',
              ...edits.modifiedFiles.map((f) => `  - ${f}`),
            );
          }
          if (legacy.length > 0) {
            lines.push(
              'Найдены legacy-артефакты OpenSpec v1. «openspec update --force» удалит их без проверки правок:',
              ...legacy.flatMap((l) => (l.files.length > 0 ? l.files : l.dirs).map((f) => `  - ${f}`)),
              'Для безопасной миграции v1 → v2 выполните «openspec update» напрямую.',
            );
          }
          lines.push('Сохраните правки отдельно или запустите «openspec-ru update --force», если они не нужны.', '');
          io.stderr.write(lines.join('\n'));
          return 1;
        }
      }
      // Все файлы соответствуют известным отпечаткам, legacy нет (или передан --force)
      const updateRes = spawnOpenspec(['update', '--force'], {
        cwd: targetDir,
        stdio: 'inherit',
        ...spawnEnv(home),
      });
      if (updateRes.status !== 0) {
        return updateRes.status ?? 1;
      }
    }
    const patchRes = applyRuPatch(targetDir, {
      dryRun,
      scope,
      homeDir,
      allowVersionMismatch,
      ...(bundleDir ? { bundleDir } : {}),
    });
    if (patchRes.ok) {
      if (!dryRun && !home) installGlobalCliShim(sourceRoot ? { sourceRoot } : {});
      io.stdout.write(`${patchRes.report}\n`);
    } else {
      io.stderr.write(`${patchRes.report}\n`);
    }
    return patchRes.exitCode;
  }

  const parsed = parseCommonFlags(argv);
  if (parsed.error) {
    io.stderr.write(`${parsed.error}${parsed.unknownFlag ? `\n\n${formatHelp(meta)}` : ''}\n`);
    return 1;
  }
  const { dryRun, scope, home, allowVersionMismatch, positionals } = parsed;

  let targetDir = process.cwd();
  if (positionals.length > 0) {
    if (positionals[0] === 'apply') {
      if (positionals[1]) targetDir = resolve(positionals[1]);
    } else {
      targetDir = resolve(positionals[0]);
    }
  }

  const result = applyRuPatch(targetDir, {
    dryRun,
    scope,
    allowVersionMismatch,
    ...(home ? { homeDir: home } : {}),
  });
  if (result.ok) {
    if (!dryRun && !home) installGlobalCliShim();
    io.stdout.write(`${result.report}\n`);
  } else {
    io.stderr.write(`${result.report}\n`);
  }
  return result.exitCode;
}

function isCliMain() {
  if (!process.argv[1]) return false;
  const selfFile = fileURLToPath(import.meta.url);
  const selfDir = dirname(selfFile);
  const argPath = resolve(process.argv[1]);
  if (argPath === selfFile || argPath === selfDir) return true;
  try {
    const realArg = realpathSync(argPath);
    const realSelf = realpathSync(selfFile);
    return realArg === realSelf || realArg === dirname(realSelf);
  } catch {
    return false;
  }
}

if (isCliMain()) {
  Promise.resolve(runCli(process.argv.slice(2))).then((code) => {
    if (code !== 0) {
      process.exitCode = code;
    }
  });
}

