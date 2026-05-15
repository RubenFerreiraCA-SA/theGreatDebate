import { DebateMessage } from "./debate-message";

export interface DebateDisplayMessage extends DebateMessage {
  displayName: string;
  modelInfo: string;
}