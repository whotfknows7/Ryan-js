import { Message, TextChannel, GuildMember } from 'discord.js';
import { updateUserXp, fetchTopUsers } from './DatabaseService';
import { config } from '../config';
import logger from '../lib/logger';
import emojiRegex from 'emoji-regex';

// Constants for Role Rewards
const ROLE_REWARDS: Record<string, { id: string, message: string, image: string }> = {
  "Homo Sapien": {
    id: process.env.ROLE_HOMO_SAPIEN || '',
    message: "🎉 Congrats {user}! You've become a **Homo Sapien** 🧔 and unlocked GIF permissions!",
    image: "https://media.discordapp.net/attachments/.../Homo_sapien.png" // (Truncated for brevity, use your full URLs)
  },
  // ... Add other roles (Homie, Veteran, etc.) from your python file here
};

export class XpService {

  static async handleMessageXp(message: Message) {
    if (message.author.bot || !message.guild) return;

    // 1. Calculate XP
    const content = message.content;
    
    // Remove URLs
    const urlRegex = /http[s]?:\/\/(?:[a-zA-Z]|[0-9]|[$-_@.&+]|[!*\\(\\),]|(?:%[0-9a-fA-F][0-9a-fA-F]))+/g;
    const cleanContent = content.replace(urlRegex, "");
    
    // Count characters (alpha only)
    const charCount = cleanContent.replace(/[^a-zA-Z]/g, "").length;

    // Count Emojis (Custom + Unicode)
    const customEmojiRegex = /<a?:\w+:\d+>/g;
    const customCount = (content.match(customEmojiRegex) || []).length;
    
    // Use 'emoji-regex' package for accurate unicode counting
    const regex = emojiRegex();
    const unicodeCount = (content.match(regex) || []).length;

    const emojiXp = (customCount + unicodeCount) * 2;
    const totalXp = charCount + emojiXp;

    if (totalXp === 0) return;

    // 2. Update DB
    await updateUserXp(message.guild.id, message.author.id, totalXp);

    // 3. Check for Role Promotions (Optional: can be heavy to check every message)
    // In your Python code, you used on_member_update to detect role changes. 
    // We can keep that pattern or check XP thresholds here if you switch to XP-based roles later.
  }

  /**
   * Called when a member's roles change (via on_member_update event)
   * Replaces: announce_role_update
   */
  static async checkRoleAnnouncements(oldMember: GuildMember, newMember: GuildMember) {
    const logChannelId = config.LOG_CHANNEL_ID; // Or specific ROLE_LOG_CHANNEL_ID
    const channel = newMember.guild.channels.cache.get(logChannelId) as TextChannel;
    if (!channel) return;

    const newRoles = newMember.roles.cache;
    const oldRoles = oldMember.roles.cache;

    // Find added roles
    const addedRoles = newRoles.filter(role => !oldRoles.has(role.id));

    addedRoles.forEach(role => {
      // Check if this role is in our rewards list
      // We search by Name because your Python code mapped by Name ("Homo Sapien")
      const reward = ROLE_REWARDS[role.name];
      if (reward) {
        channel.send({
          content: reward.message.replace('{user}', newMember.toString()),
          files: [reward.image] 
        });
      }
    });
  }
}
