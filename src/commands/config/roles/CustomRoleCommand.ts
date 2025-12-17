import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChatInputCommandInteraction, TextChannel } from 'discord.js';
import { Command } from '../../structures/CustomClient';
import { config } from '../../config';
import { ConfigService } from '../../services/ConfigService';

const CustomRoleCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('custom_role')
    .setDescription('Request a personalized role')
    .addStringOption(opt => opt.setName('name').setDescription('Role Name').setRequired(true))
    .addStringOption(opt => opt.setName('color').setDescription('Hex Color (e.g. #FF0000)').setRequired(true)),

  execute: async (interaction: ChatInputCommandInteraction) => {
    const roleName = interaction.options.getString('name', true);
    const color = interaction.options.getString('color', true);

    // Basic Validation
    if (!/^#[0-9A-F]{6}$/i.test(color)) {
      await interaction.reply({ content: '❌ Invalid Hex Color. Use format #RRGGBB', ephemeral: true });
      return;
    }

    // Get Admin Channel from Config
    const guildConfig = await ConfigService.getIds(interaction.guildId!); 
    const adminChannelId = guildConfig['adminChannel'] || config.LOG_CHANNEL_ID; // Fallback
    
    const adminChannel = interaction.guild?.channels.cache.get(adminChannelId) as TextChannel;

    if (!adminChannel) {
      await interaction.reply({ content: '❌ Admin channel not configured.', ephemeral: true });
      return;
    }

    const embed = new EmbedBuilder()
      .setTitle('📌 New Custom Role Request')
      .setDescription(`👤 **User:** ${interaction.user}\n🏷 **Name:** ${roleName}\n🎨 **Color:** ${color}`)
      .setColor(color as any);

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`role_approve_${interaction.user.id}_${roleName}_${color.replace('#', '')}`)
        .setLabel('Approve')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`role_deny_${interaction.user.id}`)
        .setLabel('Deny')
        .setStyle(ButtonStyle.Danger)
    );

    await adminChannel.send({ embeds: [embed], components: [row] });
    await interaction.reply({ content: '✅ Request submitted for approval.', ephemeral: true });
  }
};

export default CustomRoleCommand;
