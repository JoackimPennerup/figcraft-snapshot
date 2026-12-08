import { describe, expect, it } from "@effect/vitest";

import {
  GECKO_ID,
  agentSocketPath,
  chromeIdsIn,
  hostDirs,
  hostManifest,
  isHostLaunch,
} from "@/src/agent/install";
import { HOST_NAME } from "@/src/agent/protocol";

const ID = "abcdefghijklmnopabcdefghijklmnop";

describe(hostDirs, () => {
  it("finds Chrome's and Firefox's folders on a Mac", () => {
    // GIVEN a Mac user's home
    const home = "/Users/me";

    // WHEN listing where browsers look for hosts
    const dirs = hostDirs("darwin", home);

    // THEN Chrome and Firefox are among them, each in its own folder
    expect(
      dirs.filter(
        ({ browser }) => browser === "Chrome" || browser === "Firefox"
      )
    ).toStrictEqual([
      {
        browser: "Chrome",
        kind: "chromium",
        profile: "/Users/me/Library/Application Support/Google/Chrome",
        dir: "/Users/me/Library/Application Support/Google/Chrome/NativeMessagingHosts",
      },
      {
        browser: "Firefox",
        kind: "firefox",
        profile: "/Users/me/Library/Application Support/Mozilla",
        dir: "/Users/me/Library/Application Support/Mozilla/NativeMessagingHosts",
      },
    ]);
  });

  it("has none on Windows, which uses the registry", () => {
    // GIVEN Windows
    const platform = "win32";

    // WHEN listing folders
    const dirs = hostDirs(platform, String.raw`C:\Users\me`);

    // THEN there are none
    expect(dirs).toStrictEqual([]);
  });
});

describe(hostManifest, () => {
  it("allows Chromium extensions by origin and Firefox's by add-on id", () => {
    // GIVEN the binary's path and one Chrome extension id
    const path = "/Users/me/.figcraft-snapshot/bin/figcraft-snapshot-agent";

    // WHEN writing both manifests
    const chromium = hostManifest("chromium", path, [ID]);
    const firefox = hostManifest("firefox", path, [ID]);

    // THEN each names the extension the way its browser checks it
    expect([chromium, firefox]).toStrictEqual([
      {
        name: HOST_NAME,
        description: "FigCraft Snapshot's bridge to AI agents (MCP)",
        path,
        type: "stdio",
        allowed_origins: [`chrome-extension://${ID}/`],
      },
      {
        name: HOST_NAME,
        description: "FigCraft Snapshot's bridge to AI agents (MCP)",
        path,
        type: "stdio",
        allowed_extensions: [GECKO_ID],
      },
    ]);
  });
});

describe(isHostLaunch, () => {
  it("tells a browser's launch from Claude's", () => {
    // GIVEN Chrome's arguments, Firefox's, and none
    const launches = [
      [`chrome-extension://${ID}/`],
      [`/Users/me/Mozilla/NativeMessagingHosts/${HOST_NAME}.json`, GECKO_ID],
      [],
    ];

    // WHEN checking each
    const hosts = launches.map(isHostLaunch);

    // THEN only the browsers' are host launches
    expect(hosts).toStrictEqual([true, true, false]);
  });
});

describe(chromeIdsIn, () => {
  it("takes ids in both spellings, once each, and drops malformed ones", () => {
    // GIVEN the same id twice in both spellings, and a malformed one
    const args = [
      "--chrome-extension-id",
      ID,
      `--chrome-extension-id=${ID}`,
      "--chrome-extension-id=nope",
    ];

    // WHEN reading the ids
    const ids = chromeIdsIn(args);

    // THEN the good id comes once
    expect(ids).toStrictEqual([ID]);
  });
});

describe(agentSocketPath, () => {
  it("lives in the user's folder, unless the variable moves it", () => {
    // GIVEN a Mac home, with and without an override
    const home = "/Users/me";

    // WHEN finding the socket
    const paths = [
      agentSocketPath("darwin", home),
      agentSocketPath("darwin", home, "/tmp/a.sock"),
    ];

    // THEN the default is under the home, the override wins
    expect(paths).toStrictEqual([
      "/Users/me/.figcraft-snapshot/agent.sock",
      "/tmp/a.sock",
    ]);
  });
});
