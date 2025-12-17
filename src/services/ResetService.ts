import { prisma } from '../lib/prisma';
import logger from '../lib/logger';
import { fetchTopUsers, deleteUserData } from './DatabaseService';
import { addDays, isAfter, addMinutes } from 'date-fns';

export class ResetService {
  
  /**
   * Checks if a reset is needed. Run this every 5 minutes.
   * Replaces: reset_checker
   */
  static async checkResetCycle() {
    // 1. Fetch Cycle State
    let cycle = await prisma.resetCycle.findFirst();

    // Initialize if missing
    if (!cycle) {
      cycle = await prisma.resetCycle.create({
        data: {
          lastResetUtc: new Date(),
          cycleCount: 0
        }
      });
      logger.info('Initialized Reset Cycle in DB');
      return;
    }

    const now = new Date();
    const lastReset = new Date(cycle.lastResetUtc);
    
    // Check if 24 hours (or custom time) have passed
    // We add 1 day to the last reset time to find the Target Reset Time
    const nextResetTarget = addDays(lastReset, 1);

    if (isAfter(now, nextResetTarget)) {
      logger.info('Reset time reached. Initiating Unified Reset Task.');
      await this.performReset(cycle);
    }
  }

  /**
   * Performs the actual reset logic.
   * Replaces: unified_reset_task
   */
  private static async performReset(cycle: any) {
    const weeklyCycleLength = 7;
    let currentCount = cycle.cycleCount;
    let lastResetDate = new Date(cycle.lastResetUtc);
    const now = new Date();

    // Loop to catch up on missed days (e.g. if bot was offline for 3 days)
    while (isAfter(now, addDays(lastResetDate, 1))) {
      lastResetDate = addDays(lastResetDate, 1);
      currentCount = (currentCount + 1) % weeklyCycleLength;

      if (currentCount === 0) {
        logger.info('Performing WEEKLY reset actions...');
        // TODO: Add Clan XP Reset Logic here
        // await this.resetClanXp(); 
      } else {
        logger.info(`Performing DAILY reset actions (Cycle ${currentCount}/7)...`);
      }

      // Perform the daily leaderboard snapshot & wipe
      // We need to pass the "bot" or "client" here eventually to generate images
      // For now, we just handle the data side
      // await this.snapshotAndWipeXp(); 
    }

    // Update DB state
    await prisma.resetCycle.update({
      where: { id: cycle.id },
      data: {
        cycleCount: currentCount,
        lastResetUtc: lastResetDate
      }
    });
  }
}
