import { isCaptureCall } from "@/src/agent/protocol";
import type { CaptureCall } from "@/src/agent/protocol";

/** The background hands the agent script in a tab a capture to run. */
export interface AgentCaptureMessage {
  readonly type: "agent-capture";
  readonly call: CaptureCall;
}

/** The options page asks the background whether agents can reach the extension, and why not. */
export interface AgentStatusMessage {
  readonly type: "agent-status";
}

/** Whether the background holds the host's port, and the reason it last lost it. */
export interface AgentStatus {
  readonly connected: boolean;
  readonly error?: string;
}

const typed = <T extends string>(
  message: unknown,
  type: T
): message is { type: T } =>
  typeof message === "object" &&
  message !== null &&
  "type" in message &&
  message.type === type;

/**
 * Whether a runtime message hands the agent script a capture.
 *
 * @param message - Any runtime message.
 * @returns Whether it is an `AgentCaptureMessage`.
 */
export const isAgentCaptureMessage = (
  message: unknown
): message is AgentCaptureMessage =>
  typed(message, "agent-capture") &&
  "call" in message &&
  isCaptureCall(message.call);

/**
 * Whether a runtime message asks for the agent connection's status.
 *
 * @param message - Any runtime message.
 * @returns Whether it is an `AgentStatusMessage`.
 */
export const isAgentStatusMessage = (
  message: unknown
): message is AgentStatusMessage => typed(message, "agent-status");

/**
 * Whether the background's answer is an `AgentStatus`.
 *
 * @param value - What the background answered.
 * @returns Whether it says if agents are connected.
 */
export const isAgentStatus = (value: unknown): value is AgentStatus =>
  typeof value === "object" &&
  value !== null &&
  "connected" in value &&
  typeof value.connected === "boolean";
