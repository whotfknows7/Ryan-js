import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChatInputCommandInteraction, TextChannel } from 'discord.js';
import { Command } from '../../structures/CustomClient';
import { prisma } from '../../lib/prisma';
import { config } from '../../config';

// --- CLAN COMMAND LOGIC ---
const ClansCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('clans')
    .setDescription('Display Clan Wars leaderboard'),
    
  execute: async (interaction: ChatInputCommandInteraction) => {
    // 1. Calculate XP for Clan 1 and Clan 2 using Prisma Aggregates
    // This replaces the SQL "SELECT SUM(xp) FROM clan_role_1"
    const clan1 = await prisma.clanXp.aggregate({
      _sum: { xp: true },
      where: { guildId: interaction.guildId!, clanId: 1 }
    });

    const clan2 = await prisma.clanXp.aggregate({
      _sum: { xp: true },
      where: { guildId: interaction.guildId!, clanId: 2 }
    });

    const xp1 = Number(clan1._sum.xp || 0);
    const xp2 = Number(clan2._sum.xp || 0);
    const total = xp1 + xp2;

    // 2. Determine Winner & Visuals
    // (You can replace these URLs with the specific GIFs from your python file)
    let winnerImage = "https://media.discordapp.net/attachments/.../tie.gif"; 
    let description = "🏳️ **It's a tie!**";

    if (xp1 > xp2) {
      description = `🏆 **Clan 1 Leads!**\nDiff: ${(xp1 - xp2).toLocaleString()} pts`;
    } else if (xp2 > xp1) {
      description = `🏆 **Clan 2 Leads!**\nDiff: ${(xp2 - xp1).toLocaleString()} pts`;
    }

    const percent1 = total > 0 ? (xp1 / total) * 100 : 0;
    const percent2 = total > 0 ? (xp2 / total) * 100 : 0;

    // Helper for progress bar "▰▰▰▱▱"
    const createBar = (pct: number) => '▰'.repeat(Math.floor(pct / 10)) + '▱'.repeat(10 - Math.floor(pct / 10));

    const embed = new EmbedBuilder()
      .setTitle('⚔️ **CLAN WAR CONQUEST** ⚔️')
      .setDescription(description)
      .setColor('Gold')
      .addFields(
        { 
          name: `Clan 1 (${percent1.toFixed(1)}%)`, 
          value: `\`${xp1.toLocaleString()} XP\`\n${createBar(percent1)}`, 
          inline: true 
        },
        { 
          name: `Clan 2 (${percent2.toFixed(1)}%)`, 
          value: `\`${xp2.toLocaleString()} XP\`\n${createBar(percent2)}`, 
          inline: true 
        }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
};

// --- HI / LATENCY COMMAND ---
const HiCommand: Command = {
  data: new SlashCommandBuilder().setName('hi').setDescription('Check bot latency'),
  execute: async (interaction) => {
    const sent = await interaction.reply({ content: 'Pinging...', fetchReply: true });
    const roundtrip = sent.createdTimestamp - interaction.createdTimestamp;
    
    await interaction.editReply(
      `Yes Masta!\nLatency: ${roundtrip}ms\nAPI Latency: ${Math.round(interaction.client.ws.ping)}ms`
    );
  }
};

// --- REPEAT COMMAND ---
const RepeatCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('repeat')
    .setDescription('Repeat a message')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages) // Restricted
    .addStringOption(opt => opt.setName('message').setDescription('Text to repeat').setRequired(true))
    .addChannelOption(opt => opt.setName('channel').setDescription('Target channel')),
    
  execute: async (interaction: ChatInputCommandInteraction) => {
    const text = interaction.options.getString('message', true);
    const channel = (interaction.options.getChannel('channel') || interaction.channel) as TextChannel;

    if (!channel?.isTextBased()) {
      return interaction.reply({ content: 'Invalid channel.', ephemeral: true });
    }

    await channel.send(text);
    await interaction.reply({ content: 'Message sent!', ephemeral: true });
  }
};

// We usually export one default, but here we can export an array or handle loading differently.
// For simplicity in your `loadCommands`, split these into separate files:
// src/commands/general/ClansCommand.ts
// src/commands/general/HiCommand.ts
// src/commands/general/RepeatCommand.ts
// Or strictly export one default if your loader expects it. 
// BELOW is strictly for ClansCommand export:
export default ClansCommand; 
