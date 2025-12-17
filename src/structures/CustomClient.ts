import { Client, Collection, GatewayIntentBits, Partials } from 'discord.js';
import { config } from '../config'; // You created this in the previous step
import logger from '../lib/logger';

// Define a basic interface for your Commands (we'll expand this later)
export interface Command {
  data: any; // SlashCommandBuilder data
  execute: (interaction: any) => Promise<void>;
}

export class CustomClient extends Client {
  public commands: Collection<string, Command>;

  constructor() {
    super({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent, // Crucial for XP/Chatbot
        GatewayIntentBits.GuildMembers,   // Crucial for Roles/Jail
        GatewayIntentBits.GuildMessageReactions,
      ],
      partials: [
        Partials.Message, 
        Partials.Channel, 
        Partials.Reaction // Required for fetching reactions on old messages
      ],
    });

    this.commands = new Collection();
  }

  public async start() {
    try {
      await this.login(config.TOKEN);
      logger.info(`Logged in as ${this.user?.tag}`);
    } catch (error) {
      logger.error(`Failed to login: ${error}`);
      process.exit(1);
    }
  }
}
