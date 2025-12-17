import { REST, Routes, SlashCommandBuilder } from 'discord.js';
import fs from 'fs';
import path from 'path';
import { CustomClient, Command } from '../structures/CustomClient';
import { config } from '../config';
import logger from '../lib/logger';

export async function loadCommands(client: CustomClient) {
  const commandsPath = path.join(__dirname, '../commands');
  // Ensure directory exists
  if (!fs.existsSync(commandsPath)) fs.mkdirSync(commandsPath, { recursive: true });

  const commandFolders = fs.readdirSync(commandsPath);
  const slashCommands: any[] = [];

  for (const folder of commandFolders) {
    const folderPath = path.join(commandsPath, folder);
    const commandFiles = fs.readdirSync(folderPath).filter(file => file.endsWith('.ts') || file.endsWith('.js'));

    for (const file of commandFiles) {
      const filePath = path.join(folderPath, file);
      // Dynamic import
      const commandModule = await import(filePath);
      const command: Command = commandModule.default;

      if ('data' in command && 'execute' in command) {
        client.commands.set(command.data.name, command);
        slashCommands.push(command.data.toJSON());
        logger.info(`Loaded command: /${command.data.name}`);
      } else {
        logger.warn(`The command at ${filePath} is missing "data" or "execute" property.`);
      }
    }
  }

  // Register Slash Commands with Discord API
  const rest = new REST().setToken(config.TOKEN);

  try {
    logger.info('Started refreshing application (/) commands.');
    await rest.put(
      Routes.applicationGuildCommands(config.CLIENT_ID, config.GUILD_ID),
      { body: slashCommands },
    );
    logger.info('Successfully reloaded application (/) commands.');
  } catch (error) {
    logger.error(`Failed to register commands: ${error}`);
  }
}
