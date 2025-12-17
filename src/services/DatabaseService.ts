import { prisma } from '../lib/prisma';
import { Prisma } from '@prisma/client';

/**
 * DATABASE SERVICE
 * Replaces db_server_pg.py
 */

// ---------------------------------------------------------
// 1. XP & LEADERBOARD OPERATIONS (Replaces update_user_xp)
// ---------------------------------------------------------

/**
 * Adds (or subtracts) XP for a user. Clamps at 0 so it never goes negative.
 * Replaces: update_user_xp
 */
export async function updateUserXp(guildId: string, userId: string, xpDelta: number) {
  // We use a transaction to ensure we read and write safely
  await prisma.$transaction(async (tx) => {
    // 1. Fetch current XP
    const current = await tx.userXp.findUnique({
      where: {
        guildId_userId: { guildId, userId }
      }
    });

    const oldXp = current ? Number(current.xp) : 0;
    const newXp = Math.max(0, oldXp + xpDelta); // Clamp to 0

    // 2. Upsert (Update if exists, Create if not)
    await tx.userXp.upsert({
      where: { guildId_userId: { guildId, userId } },
      create: {
        guildId,
        userId,
        xp: newXp
      },
      update: {
        xp: newXp
      }
    });
  });
}

/**
 * Sets a user's XP to a specific value.
 * Replaces: set_user_xp
 */
export async function setUserXp(guildId: string, userId: string, newXp: number) {
  const safeXp = Math.max(0, newXp);
  
  await prisma.userXp.upsert({
    where: { guildId_userId: { guildId, userId } },
    create: { guildId, userId, xp: safeXp },
    update: { xp: safeXp }
  });
}

/**
 * Deletes a user from XP and Clan tables.
 * Replaces: delete_user_data
 */
export async function deleteUserData(guildId: string, userId: string) {
  await prisma.$transaction([
    prisma.userXp.deleteMany({ where: { guildId, userId } }),
    prisma.clanXp.deleteMany({ where: { guildId, userId } })
  ]);
}

/**
 * Fetches top users by XP.
 * Replaces: fetch_top_users
 */
export async function fetchTopUsers(guildId: string, limit: number = 10) {
  const users = await prisma.userXp.findMany({
    where: { guildId },
    orderBy: { xp: 'desc' },
    take: limit,
    select: { userId: true, xp: true }
  });

  // Convert BigInt to Number for JavaScript usage
  return users.map(u => ({ userId: u.userId, xp: Number(u.xp) }));
}

// ---------------------------------------------------------
// 2. CONFIGURATION OPERATIONS (Replaces ensure_constants...)
// ---------------------------------------------------------

/**
 * Ensures a configuration row exists for the guild.
 * Replaces: ensure_constants_table_for_guild
 * Note: We don't create tables anymore, we just ensure a Row exists.
 */
export async function ensureGuildConfig(guildId: string) {
  const exists = await prisma.guildConfig.findUnique({ where: { guildId } });
  
  if (!exists) {
    await prisma.guildConfig.create({
      data: { guildId }
    });
    console.log(`Initialized config for guild ${guildId}`);
  }
}

/**
 * Reads the full configuration for a guild.
 * Replaces: read_constants
 */
export async function getGuildConfig(guildId: string) {
  await ensureGuildConfig(guildId);
  return await prisma.guildConfig.findUniqueOrThrow({
    where: { guildId }
  });
}

/**
 * Updates specific parts of the guild config.
 * Example usage: updateGuildConfig('123', { jailLogs: { ... } })
 */
export async function updateGuildConfig(guildId: string, data: Prisma.GuildConfigUpdateInput) {
  await prisma.guildConfig.update({
    where: { guildId },
    data
  });
}

// ---------------------------------------------------------
// 3. UTILITY (Replaces check_database_integrity)
// ---------------------------------------------------------

export async function checkDatabaseIntegrity(): Promise<boolean> {
  try {
    // Simple query to check connection
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    console.error('Database integrity check failed:', error);
    return false;
  }
}
