import { Interaction, ButtonInteraction, TextChannel } from 'discord.js';
import { ConfigService } from '../services/ConfigService';
import { config } from '../config';

export async function handleInteraction(interaction: Interaction) {
  if (!interaction.isButton()) return;

  // Check custom ID for Vote Button
  if (interaction.customId.startsWith('vote_release_')) {
    await handleVoteToRelease(interaction);
  }
}

async function handleVoteToRelease(interaction: ButtonInteraction) {
  const targetId = interaction.customId.replace('vote_release_', '');
  const guildId = interaction.guildId!;
  
  // Fetch logs
  const jailLogs = await ConfigService.getJailLogs(guildId);
  const log = jailLogs[targetId];

  if (!log || log.status !== 'jailed') {
    return interaction.reply({ content: 'This user is no longer in jail or not found.', ephemeral: true });
  }

  // Initialize votes array if missing
  // Note: We need to cast or update the type definition in ConfigService if strict typing complains
  const votes = (log as any).votes || []; 
  const voterName = interaction.user.username;

  if (votes.includes(voterName)) {
    return interaction.reply({ content: 'You have already voted!', ephemeral: true });
  }

  // Register Vote
  votes.push(voterName);
  (log as any).votes = votes;
  
  await ConfigService.saveJailLogs(guildId, jailLogs);

  // Announce Vote
  const logChannel = interaction.guild?.channels.cache.get(config.LOG_CHANNEL_ID) as TextChannel;
  if (logChannel) {
    logChannel.send(`${interaction.user.username} voted to release <@${targetId}>. Total votes: ${votes.length}`);
  }

  return interaction.reply({ content: 'Your vote has been registered.', ephemeral: true });
}
