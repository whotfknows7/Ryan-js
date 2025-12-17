import { CustomClient } from './structures/CustomClient';
import { checkDatabaseIntegrity } from './services/DatabaseService';
import { PunishmentService } from './services/PunishmentService';
import { ResetService } from './services/ResetService';
import { loadCommands } from './handlers/CommandHandler';
import { handleInteraction } from './handlers/InteractionHandler';
import logger from './lib/logg.er';

const client = new CustomClient();

async function main() {
  // 1. Check Database Connection
  logger.info('Checking database connection...');
  const dbHealth = await checkDatabaseIntegrity();
  if (!dbHealth) {
    logger.error('CRITICAL: Database connection failed. Exiting.');
    process.exit(1);
  }
  logger.info('Database connection established.');
  
  // 2. Load Commands
  logger.info('Loading commands...');
  await loadCommands(client);
  logger.info(`Loaded ${client.commands.size} commands.`);
  
  // 3. Start Bot
  try {
    await client.start();
    logger.info('Bot started successfully.');
    
    // 4. Setup Interaction Handler
    client.on('interactionCreate', async (interaction) => {
      try {
        // Handle Slash Commands
        if (interaction.isChatInputCommand()) {
          const command = client.commands.get(interaction.commandName);
          if (command) {
            try {
              await command.execute(interaction);
            } catch (error) {
              logger.error(`Error executing command ${interaction.commandName}:`, error);
              if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({
                  content: '❌ There was an error while executing this command!',
                  ephemeral: true
                }).catch(logger.error);
              }
            }
          } else {
            logger.warn(`Unknown command attempted: ${interaction.commandName}`);
            if (!interaction.replied && !interaction.deferred) {
              await interaction.reply({
                content: '⚠️ This command is no longer available.',
                ephemeral: true
              }).catch(logger.error);
            }
          }
        }
        
        // Handle Buttons/Modals
        await handleInteraction(interaction);
      } catch (error) {
        logger.error('Critical error in interaction handler:', error);
        if (interaction.isRepliable() && !interaction.replied) {
          await interaction.reply({
            content: '💥 An unexpected error occurred. Our engineers have been notified!',
            ephemeral: true
          }).catch(logger.error);
        }
      }
    });
        // 5. EVENT LISTENERS (XP & Roles) <--- ADD THIS BLOCK
    client.on('messageCreate', async (message) => {
      // Ignore bots
      if (message.author.bot) return;
      
      // 1. Handle XP
      try {
        await XpService.handleMessageXp(message);
      } catch (error) {
        logger.error('XP Error:', error);
      }
      
      // (AI Logic used to be here, but we deleted it as requested)
    });
    
    client.on('guildMemberUpdate', async (oldMember, newMember) => {
      try {
        await XpService.checkRoleAnnouncements(oldMember, newMember);
      } catch (error) {
        logger.error('Role Announcement Error:', error);
      }
    });
    // 5. START BACKGROUND TASKS
    // Punishment Checker (Every 60 seconds)
    setInterval(async () => {
      try {
        await PunishmentService.checkExpiredPunishments(client);
      } catch (error) {
        logger.error('Punishment check failed:', error);
      }
    }, 60 * 1000);
    
    // Reset Checker (Every 5 minutes)
    setInterval(async () => {
      try {
        await ResetService.checkResetCycle();
      } catch (error) {
        logger.error('Reset cycle check failed:', error);
      }
    }, 5 * 60 * 1000);
    
    logger.info('Background services started.');
  } catch (error) {
    logger.error('Failed to start bot:', error);
    process.exit(1);
  }
}

// Global Error Handling
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  // Attempt graceful shutdown
  logger.info('Attempting graceful shutdown...');
  client.destroy().then(() => {
    logger.info('Bot destroyed successfully');
    process.exit(1);
  }).catch(shutdownError => {
    logger.error('Shutdown failed:', shutdownError);
    process.exit(1);
  });
});

// Start the application
main().catch(error => {
  logger.error('Main function crashed:', error);
  process.exit(1);
});