import type { SavedChannel } from "../db";

/** The place a product is sold, or undefined for "in person, no fees". */
export function findChannel(
  channels: SavedChannel[],
  channelId: string | undefined,
): SavedChannel | undefined {
  return channelId === undefined
    ? undefined
    : channels.find((channel) => channel.id === channelId);
}

export type ChannelDraft = {
  name: string;
  /** A fraction: 0.12 means 12%. undefined means the box is empty. */
  feeRate: number | undefined;
};

/** What is wrong with the form, as codes. The screen turns these into words (see the copy file). */
export type ChannelErrors = {
  name?: "required";
  fee?: "required" | "tooHigh";
};

export function getChannelErrors(draft: ChannelDraft): ChannelErrors {
  const errors: ChannelErrors = {};
  if (draft.name.trim() === "") errors.name = "required";
  if (draft.feeRate === undefined) errors.fee = "required";
  else if (draft.feeRate >= 1) errors.fee = "tooHigh";
  return errors;
}

export const hasChannelErrors = (errors: ChannelErrors): boolean =>
  Object.keys(errors).length > 0;
