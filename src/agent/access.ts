/**
 * The permissions agent access needs, both optional: talking to the native messaging host, and
 * scripting any tab. Agent access is on exactly while they are granted, so no setting is stored.
 */
export const AGENT_ACCESS = {
  permissions: ["nativeMessaging"],
  origins: ["<all_urls>"],
} satisfies Browser.permissions.Permissions;
