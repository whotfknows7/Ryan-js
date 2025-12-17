import dotenv from 'dotenv';
dotenv.config();

export const config = {
  TOKEN: process.env.DISCORD_BOT_TOKEN as string,
  CLIENT_ID: process.env.CLIENT_ID as string,
  GUILD_ID: process.env.GUILD_ID as string, // Primary Guild
  DATABASE_URL: process.env.DATABASE_URL as string,
  
  // Role/Channel IDs (Default to env, or fallback to constants if you prefer)
  LOG_CHANNEL_ID: process.env.LOG_CHANNEL_ID || '',
  // ... Add other IDs here as we encounter them
};

if (!config.TOKEN) throw new Error("Missing DISCORD_BOT_TOKEN");
if (!config.DATABASE_URL) throw new Error("Missing DATABASE_URL");
