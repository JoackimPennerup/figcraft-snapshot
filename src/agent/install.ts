import { HOST_NAME } from "@/src/agent/protocol";

/** The Firefox add-on id, which AMO signs the extension under. */
export const GECKO_ID = "figcraft-snapshot@joaosantos99.github.io";

/** The binary's name. */
export const AGENT_BINARY = "figcraft-snapshot-agent";

/** Where the host keeps its socket and the installed binary, under the user's home. */
export const AGENT_DIR = ".figcraft-snapshot";

/** Which family a browser's native messaging manifest is written for. */
export type HostKind = "chromium" | "firefox";

/** Where one browser looks for native messaging host manifests. */
export interface HostDir {
  readonly browser: string;
  readonly kind: HostKind;
  /** The browser's own folder: when it is missing, the browser isn't installed. */
  readonly profile: string;
  readonly dir: string;
}

const MAC_CHROMIUMS = [
  ["Chrome", "Google/Chrome"],
  ["Chrome Beta", "Google/Chrome Beta"],
  ["Chrome Canary", "Google/Chrome Canary"],
  ["Chrome for Testing", "Google/Chrome for Testing"],
  ["Chromium", "Chromium"],
  ["Brave", "BraveSoftware/Brave-Browser"],
  ["Edge", "Microsoft Edge"],
  ["Vivaldi", "Vivaldi"],
  ["Arc", "Arc/User Data"],
] as const;

const LINUX_CHROMIUMS = [
  ["Chrome", "google-chrome"],
  ["Chrome Beta", "google-chrome-beta"],
  ["Chromium", "chromium"],
  ["Brave", "BraveSoftware/Brave-Browser"],
  ["Edge", "microsoft-edge"],
  ["Vivaldi", "vivaldi"],
] as const;

const hostDir = (
  browser: string,
  kind: HostKind,
  profile: string,
  folder: string
) =>
  ({ browser, kind, profile, dir: `${profile}/${folder}` }) satisfies HostDir;

/**
 * Where each browser on this platform looks for native messaging host manifests, per user. Windows
 * reads them from the registry instead, which this doesn't write.
 *
 * @param platform - `process.platform`.
 * @param home - The user's home folder.
 * @returns The folders, empty on platforms without them.
 */
export const hostDirs = (platform: string, home: string) => {
  if (platform === "darwin") {
    const support = `${home}/Library/Application Support`;

    return [
      ...MAC_CHROMIUMS.map(([browser, folder]) =>
        hostDir(
          browser,
          "chromium",
          `${support}/${folder}`,
          "NativeMessagingHosts"
        )
      ),
      hostDir(
        "Firefox",
        "firefox",
        `${support}/Mozilla`,
        "NativeMessagingHosts"
      ),
    ];
  }

  if (platform === "linux") {
    return [
      ...LINUX_CHROMIUMS.map(([browser, folder]) =>
        hostDir(
          browser,
          "chromium",
          `${home}/.config/${folder}`,
          "NativeMessagingHosts"
        )
      ),
      hostDir(
        "Firefox",
        "firefox",
        `${home}/.mozilla`,
        "native-messaging-hosts"
      ),
    ];
  }

  return [];
};

/**
 * The native messaging host manifest for a browser family: Chromium's names the extensions allowed
 * by origin, Firefox's by add-on id.
 *
 * @param kind - The browser family.
 * @param path - The host binary's absolute path.
 * @param chromeIds - The Chromium extension ids allowed to connect.
 * @returns The manifest, to write as `<HOST_NAME>.json`.
 */
export const hostManifest = (
  kind: HostKind,
  path: string,
  chromeIds: readonly string[]
) => ({
  name: HOST_NAME,
  description: "FigCraft Snapshot's bridge to AI agents (MCP)",
  path,
  type: "stdio",
  ...(kind === "firefox"
    ? { allowed_extensions: [GECKO_ID] }
    : { allowed_origins: chromeIds.map((id) => `chrome-extension://${id}/`) }),
});

/** The environment variable that moves the socket, for both the host and the MCP server. */
export const SOCKET_ENV = "FIGCRAFT_SNAPSHOT_SOCKET";

/**
 * The socket the host listens on and MCP servers connect to: where `FIGCRAFT_SNAPSHOT_SOCKET`
 * says, else a named pipe on Windows, else a Unix socket in a folder only the user can open (Unix
 * socket paths are cut off past about 104 bytes, which the variable gets around).
 *
 * @param platform - `process.platform`.
 * @param home - The user's home folder.
 * @param override - The variable's value, if set.
 * @returns The socket's path.
 */
export const agentSocketPath = (
  platform: string,
  home: string,
  override?: string
) => {
  if (override !== undefined && override !== "") {
    return override;
  }

  return platform === "win32"
    ? String.raw`\\.\pipe\figcraft-snapshot-agent`
    : `${home}/${AGENT_DIR}/agent.sock`;
};

/**
 * Whether the binary was started by a browser as its native messaging host: Chrome passes the
 * calling extension's origin, Firefox the host manifest's path and the add-on id.
 *
 * @param args - The binary's arguments.
 * @returns Whether it should run as the host.
 */
export const isHostLaunch = (args: readonly string[]) =>
  args.some(
    (arg) =>
      arg.startsWith("chrome-extension://") ||
      arg === GECKO_ID ||
      arg.endsWith(`${HOST_NAME}.json`)
  );

/**
 * The Chromium extension ids an install names, from `--chrome-extension-id <id>` or
 * `--chrome-extension-id=<id>`, each once.
 *
 * @param args - The install's arguments.
 * @returns The ids.
 */
export const chromeIdsIn = (args: readonly string[]) => {
  const ids = new Set<string>();

  for (const [i, arg] of args.entries()) {
    if (arg === "--chrome-extension-id") {
      const id = args[i + 1];

      if (id !== undefined) {
        ids.add(id);
      }
    } else if (arg.startsWith("--chrome-extension-id=")) {
      ids.add(arg.slice("--chrome-extension-id=".length));
    }
  }

  return [...ids].filter((id) => /^[a-p]{32}$/u.test(id));
};
