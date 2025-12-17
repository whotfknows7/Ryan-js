import { 
  SlashCommandBuilder, ChatInputCommandInteraction, StringSelectMenuBuilder, 
  ActionRowBuilder, EmbedBuilder, ComponentType, RoleSelectMenuBuilder, 
  ChannelSelectMenuBuilder, ChannelType, ButtonBuilder, ButtonStyle 
} from 'discord.js';
import { Command } from '../../structures/CustomClient';
import { updateGuildConfig, getGuildConfig } from '../../services/DatabaseService';

// In-memory session store (User ID -> Config Draft)
const setupSessions = new Map<string, any>();

// The Steps of the Wizard
const STEPS = [
  { key: 'adminRole', label: 'Administrator Role', type: 'role' },
  { key: 'modRole', label: 'Moderator Role', type: 'role' },
  { key: 'adminChannel', label: 'Admins-Only Channel', type: 'channel' },
  { key: 'modChannel', label: 'Moderators-Only Channel', type: 'channel' },
  { key: 'logsChannel', label: 'Logs Channel', type: 'channel' },
  { key: 'leaderboardChannel', label: 'Leaderboard Channel', type: 'channel' },
  { key: 'clanChannel', label: 'Clan Channel', type: 'channel' },
  { key: 'jailChannel', label: 'Jail Channel', type: 'channel' }, // "Skip" logic handled in component
];

const SetupCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Configure server roles and channels (Wizard)'),

  execute: async (interaction: ChatInputCommandInteraction) => {
    // 1. Initialize Session
    const currentConfig = await getGuildConfig(interaction.guildId!) as any;
    
    setupSessions.set(interaction.user.id, {
      stepIndex: 0,
      data: { ...currentConfig } // Pre-fill with existing
    });

    await sendStep(interaction, 0);
  }
};

async function sendStep(interaction: any, stepIndex: number) {
  const step = STEPS[stepIndex];
  
  // If finished
  if (!step) {
    return finishSetup(interaction);
  }

  const session = setupSessions.get(interaction.user.id);
  const currentVal = session.data[step.key];

  const embed = new EmbedBuilder()
    .setTitle(`🛠️ Server Setup: ${step.label}`)
    .setDescription(`Current setting: ${currentVal ? `<@&${currentVal}>` : '*Not Set*'}\n\nPlease select the ${step.label}.`)
    .setColor('Blue');

  const row = new ActionRowBuilder<any>();

  if (step.type === 'role') {
    row.addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId('setup_select')
        .setPlaceholder(`Select ${step.label}`)
    );
  } else {
    row.addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId('setup_select')
        .setPlaceholder(`Select ${step.label}`)
        .addChannelTypes(ChannelType.GuildText)
    );
  }

  // Add a "Skip/Keep" button
  const btnRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('setup_next').setLabel('Keep / Skip').setStyle(ButtonStyle.Secondary)
  );

  if (interaction.isRepliable()) { // Initial command
    await interaction.reply({ embeds: [embed], components: [row, btnRow], ephemeral: true });
  } else { // Update message
    await interaction.update({ embeds: [embed], components: [row, btnRow] });
  }
}

async function finishSetup(interaction: any) {
  const session = setupSessions.get(interaction.user.id);
  
  // Save to DB
  // Note: We're mapping keys like 'adminRole' to your JSON structure in DB
  // For simplicity in this port, we save the whole IDs object
  await updateGuildConfig(interaction.guildId!, {
    ids: session.data // Saving all gathered IDs into the 'ids' JSON column
  });

  setupSessions.delete(interaction.user.id);

  await interaction.update({ 
    content: "✅ **Setup Complete!** Configuration saved.", 
    embeds: [], 
    components: [] 
  });
}

// Export for InteractionHandler
export { setupSessions, sendStep, STEPS };
export default SetupCommand;
