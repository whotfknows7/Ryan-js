import { prisma } from '../lib/prisma';
import { ensureGuildConfig } from './DatabaseService';

// Define types for your JSON structures to ensure type safety
export interface ReactionRole {
  messageId: string;
  emoji: string;
  roleId: string;
  channelId: string;
  isClanRole: boolean;
  uniqueRoles: boolean;
}

export interface JailLog {
  username: string;
  offences: number;
  punishmentEnd: string | null; // ISO Date string
  status: 'jailed' | 'released' | 'forgiven';
  hasLegendaryRole: boolean;
  messageId?: string;
}
export interface JailLog {
  username: string;
  offences: number;
  punishmentEnd: string | null;
  status: 'jailed' | 'released' | 'forgiven';
  hasLegendaryRole: boolean;
  messageId?: string;
  votes?: string[]; // <--- ADD THIS LINE
}

export class ConfigService {
  /**
   * Generic helper to update a specific JSON column in GuildConfig
   */
  private static async updateKey(guildId: string, key: string, value: any) {
    await ensureGuildConfig(guildId);
    // Prisma doesn't support deep merging JSON easily, so we fetch-modify-save
    // or use direct update if replacing the whole object.
    await prisma.guildConfig.update({
      where: { guildId },
      data: { [key]: value },
    });
  }

  // --- Reaction Roles ---
  static async getReactionRoles(guildId: string): Promise<Record<string, ReactionRole>> {
    const config = await prisma.guildConfig.findUnique({ where: { guildId } });
    return (config?.reactionRoles as Record<string, ReactionRole>) || {};
  }

  static async saveReactionRoles(guildId: string, roles: Record<string, ReactionRole>) {
    await this.updateKey(guildId, 'reactionRoles', roles);
  }

  // --- Jail Logs ---
  static async getJailLogs(guildId: string): Promise<Record<string, JailLog>> {
    const config = await prisma.guildConfig.findUnique({ where: { guildId } });
    return (config?.jailLogs as Record<string, JailLog>) || {};
  }

  static async saveJailLogs(guildId: string, logs: Record<string, JailLog>) {
    await this.updateKey(guildId, 'jailLogs', logs);
  }

  // --- Keywords ---
  static async getKeywords(guildId: string): Promise<Record<string, string[]>> {
    const config = await prisma.guildConfig.findUnique({ where: { guildId } });
    return (config?.keywords as Record<string, string[]>) || {};
  }
}
