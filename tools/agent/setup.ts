import { existsSync } from "node:fs";
import { chmod, copyFile, mkdir, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

import {
  AGENT_BINARY,
  AGENT_DIR,
  chromeIdsIn,
  hostDirs,
  hostManifest,
} from "@/src/agent/install";
import { HOST_NAME } from "@/src/agent/protocol";

const say = (line: string) => {
  process.stdout.write(`${line}\n`);
};

const installBinary = async (home: string) => {
  const bin = path.join(home, AGENT_DIR, "bin", AGENT_BINARY);

  if (process.execPath !== bin) {
    const next = `${bin}.new`;
    await mkdir(path.dirname(bin), { recursive: true, mode: 0o700 });
    await copyFile(process.execPath, next);
    await chmod(next, 0o755);
    await rename(next, bin);
  }

  return bin;
};

/**
 * Install the agent for this user: copy this binary to `~/.figcraft-snapshot/bin`, and write its
 * native messaging host manifest for every installed browser. Chromium browsers allow only the
 * extension ids given with `--chrome-extension-id` (the options page shows its own); Firefox the
 * add-on's fixed id. Replacing the binary goes through a rename, so a host still running keeps its
 * old file. Windows reads host manifests from the registry, which this doesn't write.
 *
 * @param args - The install's arguments.
 */
export const install = async (args: readonly string[]) => {
  if (process.platform === "win32") {
    say(
      "Windows isn't supported yet: its browsers read native hosts from the registry."
    );
    process.exitCode = 1;

    return;
  }

  if (path.basename(process.execPath).startsWith("bun")) {
    say("Run the compiled binary: bun run agent:install");
    process.exitCode = 1;

    return;
  }

  const home = homedir();
  const bin = await installBinary(home);
  const chromeIds = chromeIdsIn(args);
  const written: string[] = [];

  for (const dir of hostDirs(process.platform, home)) {
    const allowed = dir.kind === "firefox" || chromeIds.length > 0;

    if (allowed && existsSync(dir.profile)) {
      // oxlint-disable-next-line no-await-in-loop -- a handful of small files, one browser at a time
      await mkdir(dir.dir, { recursive: true });
      // oxlint-disable-next-line no-await-in-loop -- a handful of small files, one browser at a time
      await writeFile(
        path.join(dir.dir, `${HOST_NAME}.json`),
        `${JSON.stringify(hostManifest(dir.kind, bin, chromeIds), null, 2)}\n`
      );
      written.push(dir.browser);
    }
  }

  say(`Installed ${bin}`);
  say(
    written.length > 0
      ? `Host registered for: ${written.join(", ")}`
      : "No browser registered."
  );

  if (chromeIds.length === 0) {
    say(
      "Chrome and other Chromium browsers need the extension's id: copy the command from FigCraft Snapshot's options page."
    );
  }

  say("Add it to Claude Code:");
  say(`  claude mcp add figcraft-snapshot -- ${bin}`);
};
