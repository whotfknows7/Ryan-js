import { SlashCommandBuilder, EmbedBuilder, ChatInputCommandInteraction } from 'discord.js';
import { Command } from '../../structures/CustomClient';
import { ConfigService } from '../../services/ConfigService';
import { formatDistanceToNow } from 'date-fns';

const CrimeCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('crime_investigation')
    .setDescription('View the Torture Chamber leaderboard or criminal record')
    .addUserOption(opt => opt.setName('member').setDescription('Investigate specific member')),

  execute: async (interaction: ChatInputCommandInteraction) => {
    const targetUser = interaction.options.getUser('member');
    const guildId = interaction.guildId!;
    const jailLogs = await ConfigService.getJailLogs(guildId);

    // 1. Specific Member Report
    if (targetUser) {
      const log = jailLogs[targetUser.id];
      if (!log) {
        return interaction.reply({
          embeds: [new EmbedBuilder()
            .setTitle('🕊️ CLEAN RECORD')
            .setDescription(`<@${targetUser.id}> has never entered the Torture Chamber!`)
            .setColor('Green')]
        });
      }

      const isJailed = log.status === 'jailed' && log.punishmentEnd;
      let statusStr = "🆓 Released";
      let color = 0x00FF00; // Green

      if (isJailed && log.punishmentEnd) {
        const endDate = new Date(log.punishmentEnd);
        if (endDate > new Date()) {
            statusStr = `🔄 Serving Sentence (Ends ${formatDistanceToNow(endDate, { addSuffix: true })})`;
            color = 0xFFA500; // Orange
        }
      }

      const embed = new EmbedBuilder()
        .setTitle(`🦹‍♂️ CRIMINAL DOSSIER: ${log.username}`)
        .setColor(color)
        .setThumbnail("https://media.tenor.com/9vNrcVYLVicAAAPo/caught-mug-shot.mp4")
        .addFields(
            { name: '**IDENTITY**', value: `\`\`\`ID: ${targetUser.id}\`\`\``, inline: false },
            { name: '**STATUS**', value: statusStr, inline: false },
            { name: '⚖️ **OFFENCE HISTORY**', value: `\`\`\`ansi\n\u001b[0;31m${log.offences} CONVICTIONS\u001b[0m\`\`\``, inline: false }
        );

      return interaction.reply({ embeds: [embed] });
    }

    // 2. Leaderboard
    const sorted = Object.entries(jailLogs)
        .sort(([, a], [, b]) => b.offences - a.offences)
        .slice(0, 15);

    const embed = new EmbedBuilder()
        .setTitle('🔥 TORTURE CHAMBER LEADERBOARD')
        .setDescription('Most notorious rule-breakers')
        .setColor('DarkRed')
        .setThumbnail("https://media.tenor.com/9vNrcVYLVicAAAPo/caught-mug-shot.mp4");

    if (sorted.length === 0) {
        embed.addFields({ name: '🎉 ALL CLEAR!', value: 'The chamber is empty.' });
    } else {
        sorted.forEach(([uid, data], index) => {
            const endDate = data.punishmentEnd ? new Date(data.punishmentEnd) : null;
            const isActive = data.status === 'jailed' && endDate && endDate > new Date();
            const statusIcon = isActive ? '⏳' : '🔓';
            
            embed.addFields({
                name: `#${index + 1} ━ ${data.username}`,
                value: `\`\`\`📜 Offences: ${data.offences} | ${statusIcon}\`\`\``
            });
        });
    }

    return interaction.reply({ embeds: [embed] });
  }
};

export default CrimeCommand;
