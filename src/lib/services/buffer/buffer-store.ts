import type { Prisma } from "@/app/generated/prisma/client"
import prisma from "@/lib/prisma"
import { getBufferBoard, type BufferBoard } from "./buffer"
import {
  getBufferPostInvestments,
  type BufferPostInvestment,
  type BufferPostVideoAd,
} from "./post-investment"

const SNAPSHOT_ID = "default"

/** Conjunto vinculado a mano a un post (los nombres quedan por si sale del catálogo). */
export type BufferManualAd = {
  campaignId: string
  campaignName: string
  adgroupId: string
  adgroupName: string
}

export type BufferManualAds = Record<string, BufferManualAd[]>

export type BufferManualAdKey = { campaignId: string; adgroupId: string }

export type StoredBufferSnapshot = {
  board: BufferBoard
  investments: BufferPostInvestment[]
  catalog: BufferPostVideoAd[]
  manualAds: BufferManualAds
  syncedAt: string
  tiktokSyncedAt: string | null
}

function readInvestments(value: Prisma.JsonValue): {
  posts: BufferPostInvestment[]
  catalog: BufferPostVideoAd[]
  manualAds: BufferManualAds
  tiktokSyncedAt: string | null
} {
  if (Array.isArray(value)) {
    return {
      posts: value as BufferPostInvestment[],
      catalog: [],
      manualAds: {},
      tiktokSyncedAt: null,
    }
  }
  if (value && typeof value === "object") {
    const record = value as {
      posts?: unknown
      catalog?: unknown
      manualAds?: unknown
      tiktokSyncedAt?: unknown
    }
    return {
      posts: Array.isArray(record.posts) ? (record.posts as BufferPostInvestment[]) : [],
      catalog: Array.isArray(record.catalog) ? (record.catalog as BufferPostVideoAd[]) : [],
      manualAds:
        record.manualAds && typeof record.manualAds === "object"
          ? (record.manualAds as BufferManualAds)
          : {},
      tiktokSyncedAt:
        typeof record.tiktokSyncedAt === "string" ? record.tiktokSyncedAt : null,
    }
  }
  return { posts: [], catalog: [], manualAds: {}, tiktokSyncedAt: null }
}

function asSnapshot(row: {
  board: Prisma.JsonValue
  investments: Prisma.JsonValue
  syncedAt: Date
}): StoredBufferSnapshot {
  const stored = readInvestments(row.investments)
  return {
    board: row.board as BufferBoard,
    investments: stored.posts,
    catalog: stored.catalog,
    manualAds: stored.manualAds,
    syncedAt: row.syncedAt.toISOString(),
    tiktokSyncedAt: stored.tiktokSyncedAt,
  }
}

function tiktokPostsFromBoard(board: BufferBoard) {
  return board.posts.flatMap((post) => {
    if (post.channelService.toLowerCase() !== "tiktok") return []
    return [
      {
        id: post.id,
        text: post.text,
        externalLink: post.externalLink,
        thumbnail: post.assets.find((asset) => asset.thumbnail)?.thumbnail ?? null,
      },
    ]
  })
}

const EMPTY_INVESTMENTS = {
  posts: [],
  catalog: [],
} as unknown as Prisma.InputJsonValue

type StoredInvestments = ReturnType<typeof readInvestments>

/** Relee con bloqueo: una sincronización y una edición manual no se pisan. */
async function updateStoredInvestments(
  change: (current: StoredInvestments) => StoredInvestments
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "BufferSnapshot" WHERE id = ${SNAPSHOT_ID} FOR UPDATE`
    const row = await tx.bufferSnapshot.findUnique({ where: { id: SNAPSHOT_ID } })
    if (!row) {
      throw new Error(
        "No hay datos de Buffer guardados. Pulsa Actualizar para consultar Buffer primero."
      )
    }
    return tx.bufferSnapshot.update({
      where: { id: SNAPSHOT_ID },
      data: {
        investments: change(
          readInvestments(row.investments)
        ) as unknown as Prisma.InputJsonValue,
      },
    })
  })
}

function sameManualAd(left: BufferManualAdKey, right: BufferManualAdKey) {
  return left.campaignId === right.campaignId && left.adgroupId === right.adgroupId
}

/** Vincula conjuntos del catálogo TikTok a un post de Buffer. */
export async function addBufferManualAds(input: {
  postId: string
  ads: BufferManualAdKey[]
}): Promise<BufferManualAds> {
  const postId = input.postId.trim()
  if (!postId || input.ads.length === 0) {
    throw new Error("Elige al menos una campaña y un conjunto.")
  }

  const row = await updateStoredInvestments((current) => {
    const linked = [...(current.manualAds[postId] ?? [])]
    for (const key of input.ads) {
      if (linked.some((item) => sameManualAd(item, key))) continue
      const found = current.catalog.find((ad) => sameManualAd(ad, key))
      if (!found) {
        throw new Error(
          "Ese conjunto ya no está en los datos guardados. Pulsa Actualizar métricas TikTok."
        )
      }
      linked.push({
        campaignId: found.campaignId,
        campaignName: found.campaignName,
        adgroupId: found.adgroupId,
        adgroupName: found.adgroupName,
      })
    }
    return { ...current, manualAds: { ...current.manualAds, [postId]: linked } }
  })
  return readInvestments(row.investments).manualAds
}

export async function removeBufferManualAd(
  input: { postId: string } & BufferManualAdKey
): Promise<BufferManualAds> {
  const row = await updateStoredInvestments((current) => {
    const { [input.postId]: linked = [], ...others } = current.manualAds
    const remaining = linked.filter((item) => !sameManualAd(item, input))
    return {
      ...current,
      manualAds:
        remaining.length > 0 ? { ...others, [input.postId]: remaining } : others,
    }
  })
  return readInvestments(row.investments).manualAds
}

export async function getSavedBufferSnapshot(): Promise<StoredBufferSnapshot | null> {
  const row = await prisma.bufferSnapshot.findUnique({
    where: { id: SNAPSHOT_ID },
  })
  if (!row) return null
  return asSnapshot(row)
}

export async function refreshBufferBoard(
  organizationId?: string | null
): Promise<StoredBufferSnapshot> {
  const board = await getBufferBoard(organizationId)
  const syncedAt = new Date()

  const row = await prisma.bufferSnapshot.upsert({
    where: { id: SNAPSHOT_ID },
    create: {
      id: SNAPSHOT_ID,
      board: board as unknown as Prisma.InputJsonValue,
      investments: EMPTY_INVESTMENTS,
      syncedAt,
    },
    update: {
      board: board as unknown as Prisma.InputJsonValue,
      syncedAt,
    },
  })

  return asSnapshot(row)
}

export async function refreshBufferTikTokInvestments(): Promise<StoredBufferSnapshot> {
  const existing = await prisma.bufferSnapshot.findUnique({
    where: { id: SNAPSHOT_ID },
  })
  if (!existing) {
    throw new Error(
      "No hay datos de Buffer guardados. Pulsa Actualizar para consultar Buffer primero."
    )
  }

  const board = existing.board as BufferBoard
  const { posts, catalog } = await getBufferPostInvestments(tiktokPostsFromBoard(board))
  const tiktokSyncedAt = new Date().toISOString()
  const row = await updateStoredInvestments((current) => ({
    posts,
    catalog,
    manualAds: current.manualAds,
    tiktokSyncedAt,
  }))

  return asSnapshot(row)
}

/** Buffer + métricas TikTok en una sola pasada. */
export async function refreshBufferSnapshot(
  organizationId?: string | null
): Promise<StoredBufferSnapshot> {
  await refreshBufferBoard(organizationId)
  return refreshBufferTikTokInvestments()
}
