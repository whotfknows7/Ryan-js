import { Client, TextChannel } from 'discord.js';
import { ConfigService, JailLog } from './ConfigService';
import { config } from '../config'; // Your env config
import logger from '../lib/logger';

export class PunishmentService {
  
  /**
   * Run this every minute via setInterval in index.ts
   * Replaces: check_punished_members loop
   */
  static async checkExpiredPunishments(client: Client) {
    const guildId = config.GUILD_ID;
    const guild = client.guilds.cache.get(guildId);
    if (!guild) return;

    const jailLogs = await ConfigService.getJailLogs(guildId);
    const now = new Date();
    let updated = false;

    for (const [userId, log] of Object.entries(jailLogs)) {
      // Skip if released or no end time
      if (log.status !== 'jailed' || !log.punishmentEnd) continue;

      const endDate = new Date(log.punishmentEnd);
      
      if (now >= endDate) {
        // Time to release
        await this.releaseMember(client, guildId, userId, log);
        delete jailLogs[userId]; // Remove from logs after release
        updated = true;
      }
    }

    if (updated) {
      await ConfigService.saveJailLogs(guildId, jailLogs);
    }
  }

  static async releaseMember(client: Client, guildId: string, userId: string, log: JailLog) {
    const guild = client.guilds.cache.get(guildId);
    if (!guild) return;

    try {
      const member = await guild.members.fetch(userId).catch(() => null);
      if (!member) return; // Member left server

      // TODO: Define these IDs in your config.ts
      const GROUND_ROLE_ID = process.env.GROUND_ROLE_ID || '';
      const LEGENDARY_ROLE_ID = process.env.LEGENDARY_ROLE_ID || '';

      // Remove Ground Role
      if (member.roles.cache.has(GROUND_ROLE_ID)) {
        await member.roles.remove(GROUND_ROLE_ID);
      }

      // Restore Legendary Role
      if (log.hasLegendaryRole) {
        await member.roles.add(LEGENDARY_ROLE_ID);
      }

      // Log to channel
      const logChannel = guild.channels.cache.get(config.LOG_CHANNEL_ID) as TextChannel;
      if (logChannel) {
        logChannel.send(`✅ **Member Released Automatically**: <@${userId}> (Offences: ${log.offences})`);
      }
      
      logger.info(`Automatically released member ${userId}`);

    } catch (error) {
      logger.error(`Failed to release member ${userId}: ${error}`);
    }
  }
}
