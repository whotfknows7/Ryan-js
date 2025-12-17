import { createCanvas, GlobalFonts, Image, loadImage } from '@napi-rs/canvas';
import { request } from 'undici'; // Built-in Node fetch replacement (faster)
import path from 'path';
import fs from 'fs';

// Constants
const FONT_PATH = path.join(__dirname, '../../assets/fonts/TT_Fors_Trial_Bold.ttf');
const EMOJI_CACHE_DIR = path.join(__dirname, '../../assets/emojis');

// Ensure directories exist
if (!fs.existsSync(EMOJI_CACHE_DIR)) fs.mkdirSync(EMOJI_CACHE_DIR, { recursive: true });

// Register Font (if you have the .ttf file, otherwise it falls back to system font)
if (fs.existsSync(FONT_PATH)) {
  GlobalFonts.registerFromPath(FONT_PATH, 'CustomFont');
}

export class ImageService {
  
  /**
   * Generates the Leaderboard Image
   * Replaces: create_leaderboard_image
   */
  static async generateLeaderboard(users: { 
    rank: number; 
    username: string; 
    avatarUrl: string | null; 
    xp: number 
  }[]) {
    const width = 800;
    const height = 600;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    // Clear background (Transparent)
    ctx.clearRect(0, 0, width, height);

    // Font Setup
    const fontName = fs.existsSync(FONT_PATH) ? 'CustomFont' : 'Arial';
    ctx.font = `28px "${fontName}"`;

    if (users.length === 0) {
      ctx.fillStyle = 'white';
      ctx.fillText("Bruh sadly No-one is yapping right now...", 10, 50);
      return canvas.toBuffer('image/png');
    }

    let yPosition = 10;
    const padding = 10;
    const rankColors: Record<number, string> = {
      1: '#FFD700', // Gold
      2: '#E6E8FA', // Silver
      3: '#CD7F32', // Bronze
    };

    for (const user of users) {
      // 1. Draw Background Bar (Rounded Rectangle)
      const bgColor = rankColors[user.rank] || '#36393e';
      
      ctx.fillStyle = bgColor;
      ctx.beginPath();
      // roundRect(x, y, w, h, radius)
      ctx.roundRect(padding, yPosition, width - (padding * 2), 57, 10);
      ctx.fill();

      // 2. Draw Avatar
      try {
        const avatarUrl = user.avatarUrl || 'https://cdn.discordapp.com/embed/avatars/0.png';
        const avatarImage = await this.fetchImage(avatarUrl);
        
        // Draw Rounded Avatar
        ctx.save();
        ctx.beginPath();
        // Circle mask
        ctx.arc(padding + 28.5, yPosition + 28.5, 28.5, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(avatarImage, padding, yPosition, 57, 57);
        ctx.restore();
      } catch (e) {
        console.error(`Failed to load avatar for ${user.username}`);
      }

      // 3. Draw Rank Text
      ctx.fillStyle = 'white';
      ctx.strokeStyle = 'black';
      ctx.lineWidth = 2;
      
      const rankText = `#${user.rank}`;
      const rankX = padding + 65;
      const textY = yPosition + 38; // Vertically centered approx

      ctx.strokeText(rankText, rankX, textY);
      ctx.fillText(rankText, rankX, textY);

      // 4. Draw Separator |
      const rankWidth = ctx.measureText(rankText).width;
      const separatorX = rankX + rankWidth + 10;
      this.drawSeparator(ctx, separatorX, textY);

      // 5. Draw Name & Emojis
      const nameStartX = separatorX + 20;
      // We assume max width for name is approx 500px
      const endX = await this.renderNameWithEmojis(ctx, user.username, nameStartX, textY, 450);

      // 6. Draw Separator 2
      const sep2X = endX + 10;
      this.drawSeparator(ctx, sep2X, textY);

      // 7. Draw XP
      const xpText = `XP: ${this.formatPoints(user.xp)} pts`;
      const xpX = sep2X + 20;
      ctx.strokeText(xpText, xpX, textY);
      ctx.fillText(xpText, xpX, textY);

      // Increment Y position for next user
      yPosition += 60;
    }

    return canvas.toBuffer('image/png');
  }

  // --- Helpers ---

  /**
   * Draws the vertical separator | with stroke
   */
  private static drawSeparator(ctx: any, x: number, y: number) {
    ctx.strokeText('|', x, y);
    ctx.fillText('|', x, y);
  }

  /**
   * Formats points (e.g. 1500 -> 1.5 k)
   */
  private static formatPoints(points: number): string {
    if (points >= 1_000_000) {
      const num = points / 1_000_000;
      return `${Number.isInteger(num) ? num : num.toFixed(1)} m`;
    } else if (points >= 1_000) {
      const num = points / 1_000;
      return `${Number.isInteger(num) ? num : num.toFixed(1)} k`;
    }
    return points.toString();
  }

  /**
   * Renders text and appends emojis at the end
   * Replaces: render_nickname_with_emoji_images
   */
  private static async renderNameWithEmojis(
    ctx: any, 
    text: string, 
    x: number, 
    y: number, 
    maxWidth: number
  ): Promise<number> {
    // 1. Separate Text and Emojis
    // Simple regex for emojis (Surrogates + common ranges)
    const emojiRegex = /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;
    
    const textPart = text.replace(emojiRegex, '').trim();
    const emojis = text.match(emojiRegex) || [];

    // 2. Truncate Text if needed
    let displayText = textPart;
    let currentWidth = ctx.measureText(displayText).width;
    
    // Reserve space for emojis (approx 30px per emoji)
    const emojiSpace = emojis.length * 35;
    const maxTextWidth = maxWidth - emojiSpace;

    if (currentWidth > maxTextWidth) {
      // Binary search truncation could be better, but loop is simple for now
      while (ctx.measureText(displayText + '...').width > maxTextWidth && displayText.length > 0) {
        displayText = displayText.slice(0, -1);
      }
      displayText += '...';
    }

    // 3. Draw Text
    ctx.strokeText(displayText, x, y);
    ctx.fillText(displayText, x, y);

    // 4. Draw Emojis
    let currentX = x + ctx.measureText(displayText).width + 5;
    const emojiSize = 28;

    for (const char of emojis) {
      // Don't draw if we exceed width
      if (currentX + emojiSize > x + maxWidth) break;

      const img = await this.fetchEmojiImage(char);
      if (img) {
        // Center emoji vertically relative to text base (approx)
        ctx.drawImage(img, currentX, y - emojiSize + 4, emojiSize, emojiSize);
        currentX += emojiSize + 5;
      }
    }

    return currentX;
  }

  /**
   * Fetches an image from URL and caches it in memory (or creates Buffer)
   */
  private static async fetchImage(url: string) {
    const { body } = await request(url);
    const buffer = await body.arrayBuffer();
    return await loadImage(Buffer.from(buffer));
  }

  /**
   * Fetches emoji image from GitHub (matching your Python logic)
   */
  private static async fetchEmojiImage(char: string) {
    const hex = char.codePointAt(0)?.toString(16);
    if (!hex) return null;

    const url = `https://github.com/whotfknows7/bangbang/raw/main/unicode/64/${hex}.png`;
    const filename = path.join(EMOJI_CACHE_DIR, `${hex}.png`);

    try {
      // Check cache first
      if (fs.existsSync(filename)) {
        return await loadImage(filename);
      }

      // Download
      const { statusCode, body } = await request(url);
      if (statusCode !== 200) return null;

      const buffer = Buffer.from(await body.arrayBuffer());
      fs.writeFileSync(filename, buffer);
      
      return await loadImage(buffer);
    } catch (e) {
      // console.error(`Failed to fetch emoji ${char}`);
      return null;
    }
  }
}
