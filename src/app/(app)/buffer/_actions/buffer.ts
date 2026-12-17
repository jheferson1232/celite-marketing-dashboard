"use server"

import { createServerAction } from "@/lib/create-server-action"
import {
  addBufferManualAds,
  getSavedBufferSnapshot,
  refreshBufferBoard,
  refreshBufferSnapshot,
  refreshBufferTikTokInvestments,
  removeBufferManualAd,
  type BufferManualAdKey,
} from "@/lib/services/buffer/buffer-store"

export const getSavedBufferSnapshotAction = createServerAction(async () =>
  getSavedBufferSnapshot()
)

export const refreshBufferBoardAction = createServerAction(
  async (organizationId: string | null) => refreshBufferBoard(organizationId)
)

export const refreshBufferTikTokInvestmentsAction = createServerAction(async () =>
  refreshBufferTikTokInvestments()
)

export const addBufferManualAdsAction = createServerAction(
  async (input: { postId: string; ads: BufferManualAdKey[] }) =>
    addBufferManualAds(input)
)

export const removeBufferManualAdAction = createServerAction(
  async (input: { postId: string } & BufferManualAdKey) =>
    removeBufferManualAd(input)
)

export const refreshBufferSnapshotAction = createServerAction(
  async (organizationId: string | null) => refreshBufferSnapshot(organizationId)
)
