import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, ChatInputCommandInteraction, TextChannel } from 'discord.js';
import { Command } from '../../structures/CustomClient';
import { ConfigService } from '../../services/ConfigService';
import { PunishmentService } from '../../services/PunishmentService';
import { addMinutes, addHours, addDays, addWeeks } from 'date-fns';
import { config } from '../../config';

// Constants for duration calculation
const getPunishmentDuration = (offences: number) => {
  // 1-indexed in python code: 0=30m, 1=1h, etc.
  const now = new Date();
  switch (offences) {
    case 1: return addMinutes(now, 30);
    case 2: return addHours(now, 1);
    case 3: return addHours(now, 12);
    case 4: return addHours(now, 36);
    case 5: return addDays(now, 7);
    case 6: return addWeeks(now, 2);
    case 7: return addWeeks(now, 4);
    default: return addWeeks(now, 52); // Cap at 1 year for 8+ (though logic bans at 8)
  }
};

const PunishCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('moderation')
    .setDescription('Moderation system commands')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addSubcommand(sub => 
      sub.setName('punish')
         .setDescription('Punish a member')
         .addUserOption(opt => opt.setName('member').setDescription('Target member').setRequired(true))
         .addStringOption(opt => opt.setName('reason').setDescription('Reason').setRequired(true))
    )
    .addSubcommand(sub => 
      sub.setName('forgive')
         .setDescription('Forgive a member')
         .addUserOption(opt => opt.setName('member').setDescription('Target member').setRequired(true))
    )
    .addSubcommand(sub => 
      sub.setName('lessen')
         .setDescription('Reduce punishment (lets_go_ez)')
         .addUserOption(opt => opt.setName('member').setDescription('Target member').setRequired(true))
    ),

  execute: async (interaction: ChatInputCommandInteraction) => {
    const subcommand = interaction.options.getSubcommand();
    const targetUser = interaction.options.getUser('member', true);
    const guild = interaction.guild!;
    const member = await guild.members.fetch(targetUser.id).catch(() => null);

    if (!member) {
      await interaction.reply({ content: 'Member not found!', ephemeral: true });
      return;
    }

    const jailLogs = await ConfigService.getJailLogs(guild.id);
    const userId = member.id;
    const GROUND_ROLE_ID = process.env.GROUND_ROLE_ID || '';
    const LEGENDARY_ROLE_ID = process.env.LEGENDARY_ROLE_ID || '';
    const LOG_CHANNEL_ID = config.LOG_CHANNEL_ID;
    
    // --- PUNISH LOGIC ---
    if (subcommand === 'punish') {
      const reason = interaction.options.getString('reason', true);
      let log = jailLogs[userId] || { 
        username: member.user.username, 
        offences: 0, 
        status: 'released', 
        hasLegendaryRole: false, 
        punishmentEnd: null 
      };

      // 1. Check if already Jailed (Increase Offence)
      if (log.status === 'jailed') {
        log.offences = Math.min(log.offences + 1, 8);
        
        // Ban Condition
        if (log.offences >= 8) {
          await member.ban({ reason: 'Reached 8 offences' });
          delete jailLogs[userId];
          await ConfigService.saveJailLogs(guild.id, jailLogs);
          await interaction.reply({ content: `${member} has been banned for 8 offences.`, ephemeral: true });
          return;
        }

        log.punishmentEnd = getPunishmentDuration(log.offences).toISOString();
        await ConfigService.saveJailLogs(guild.id, jailLogs);

        const embed = new EmbedBuilder()
          .setTitle('Member Already Punished')
          .setColor('Red')
          .addFields(
            { name: 'Offences Increased', value: `${log.offences - 1} → ${log.offences}` },
            { name: 'Reason', value: reason }
          );
        
        const logChannel = guild.channels.cache.get(LOG_CHANNEL_ID) as TextChannel;
        if (logChannel) logChannel.send({ embeds: [embed] });
        
        await interaction.reply({ content: 'Offence count increased.', ephemeral: true });
        return;
      }

      // 2. Initial Jail Logic
      const hasLegendary = member.roles.cache.has(LEGENDARY_ROLE_ID);
      if (hasLegendary) await member.roles.remove(LEGENDARY_ROLE_ID);
      await member.roles.add(GROUND_ROLE_ID);

      log.offences += 1;
      log.status = 'jailed';
      log.hasLegendaryRole = hasLegendary;
      log.punishmentEnd = getPunishmentDuration(log.offences).toISOString();
      log.username = member.user.username;

      // Create "Vote to Release" Button
      const button = new ButtonBuilder()
        .setCustomId(`vote_release_${userId}`)
        .setLabel('Vote to Release')
        .setStyle(ButtonStyle.Danger);
      
      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(button);

      // Send to Jail Channel (Message Search Channel)
      const SEARCH_CHANNEL_ID = process.env.MESSAGE_SEARCH_CHANNEL_ID || '';
      const searchChannel = guild.channels.cache.get(SEARCH_CHANNEL_ID) as TextChannel;
      let messageId = '';
      
      if (searchChannel) {
        const msg = await searchChannel.send({
          embeds: [new EmbedBuilder()
            .setTitle(`${member.user.username} has been thrown into the Torture Chamber!`)
            .setDescription(`**Reason:** ${reason}`)
            .setColor('Red')],
          components: [row]
        });
        messageId = msg.id;
      }

      log.messageId = messageId;
      jailLogs[userId] = log;
      await ConfigService.saveJailLogs(guild.id, jailLogs);

      await interaction.reply({ content: `Member punished.`, ephemeral: true });
    }

    // --- FORGIVE LOGIC ---
    else if (subcommand === 'forgive') {
      if (!jailLogs[userId]) {
        await interaction.reply({ content: 'Member is not in the system.', ephemeral: true });
        return;
      }

      const log = jailLogs[userId];
      
      // Call shared release logic
      await PunishmentService.releaseMember(interaction.client as CustomClient, guild.id, userId, log);

      log.status = 'forgiven';
      log.punishmentEnd = null;
      await ConfigService.saveJailLogs(guild.id, jailLogs);

      await interaction.reply({ content: `${member} has been forgiven.`, ephemeral: true });
    }

    // --- LESSEN (LETS GO EZ) LOGIC ---
    else if (subcommand === 'lessen') {
        const log = jailLogs[userId];
        if (!log || log.offences === 0) {
            await interaction.reply({ content: 'Member has no offences.', ephemeral: true });
            return;
        }

        log.offences -= 1;
        
        if (log.offences === 0) {
            // Full release if 0
             await PunishmentService.releaseMember(interaction.client as CustomClient, guild.id, userId, log);
             delete jailLogs[userId];
             await interaction.reply({ content: 'Offences reduced to 0. Member released.', ephemeral: true });
        } else {
            // Just reduce time
            log.punishmentEnd = getPunishmentDuration(log.offences).toISOString();
            await interaction.reply({ content: `Offences reduced to ${log.offences}. Time recalculated.`, ephemeral: true });
        }
        
        await ConfigService.saveJailLogs(guild.id, jailLogs);
    }
  }
};

export default PunishCommand;
