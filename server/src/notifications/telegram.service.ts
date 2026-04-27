import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);
  private readonly botToken: string;
  private readonly enabled: boolean;

  constructor(private readonly configService: ConfigService) {
    this.botToken = this.configService.get<string>('TELEGRAM_BOT_TOKEN') || '';
    this.enabled = this.configService.get<string>('TELEGRAM_ENABLED') === 'true';
  }

  async sendMessage(chatId: string, text: string, parseMode: 'HTML' | 'Markdown' = 'HTML'): Promise<boolean> {
    if (!this.enabled || !this.botToken) {
      this.logger.warn('Telegram is disabled or not configured');
      return false;
    }

    try {
      const url = `https://api.telegram.org/bot${this.botToken}/sendMessage`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: parseMode,
          disable_web_page_preview: true,
        }),
      });

      const result = await response.json();

      if (!result.ok) {
        this.logger.error(`Telegram API error: ${result.description}`);
        return false;
      }

      return true;
    } catch (error) {
      this.logger.error(`Failed to send Telegram message: ${error}`);
      return false;
    }
  }

  formatDigestMessage(data: {
    date: string;
    criticalCount: number;
    overdueCount: number;
    blockedCount: number;
    items: Array<{
      priority: string;
      title: string;
      owner: string;
      dueDate: string;
      progress: number;
      type: string;
    }>;
  }): string {
    const priorityEmoji: Record<string, string> = {
      P1_CRITICAL: '\u{1F534}', // Red circle
      P2_HIGH: '\u{1F7E0}', // Orange circle
      P3_MEDIUM: '\u{1F7E1}', // Yellow circle
      P4_LOW: '\u{1F7E2}', // Green circle
    };

    const typeEmoji: Record<string, string> = {
      task: '\u{1F4CB}', // Clipboard
      ticket: '\u{1F3AB}', // Ticket
      maintenance: '\u{1F527}', // Wrench
    };

    let message = `\u{1F4CC} <b>Daily Digest \u2013 ${data.date}</b>\n`;
    message += '\u2501'.repeat(20) + '\n';
    message += `\u{1F525} Critici: ${data.criticalCount} | \u23F0 Overdue: ${data.overdueCount} | \u{1F6A7} Bloccati: ${data.blockedCount}\n`;
    message += '\u2501'.repeat(20) + '\n\n';

    if (data.items.length === 0) {
      message += '\u2705 Nessuna attivit\u00e0 urgente!\n';
    } else {
      message += '\u26A1 <b>IMMINENTI</b>\n\n';

      for (const item of data.items.slice(0, 10)) {
        const emoji = priorityEmoji[item.priority] || '\u26AA';
        const typeIcon = typeEmoji[item.type] || '\u{1F4CB}';
        const progressBar = this.createProgressBar(item.progress);

        message += `${emoji} [${item.priority.split('_')[0]}] ${item.title}\n`;
        message += `   ${typeIcon} ${item.type} | \u{1F464} ${item.owner || 'Non assegnato'}\n`;
        message += `   \u23F1 Scade: ${item.dueDate} | ${progressBar} ${item.progress}%\n\n`;
      }
    }

    return message;
  }

  private createProgressBar(percent: number): string {
    const filled = Math.round(percent / 10);
    const empty = 10 - filled;
    return '\u2588'.repeat(filled) + '\u2591'.repeat(empty);
  }
}
