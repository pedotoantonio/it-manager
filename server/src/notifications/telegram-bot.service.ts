import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service';
import { TelegramService } from './telegram.service';

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    from: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
    };
    chat: {
      id: number;
      type: string;
    };
    text?: string;
    date: number;
  };
}

interface LinkCode {
  userId: string;
  code: string;
  expiresAt: Date;
}

@Injectable()
export class TelegramBotService implements OnModuleInit {
  private readonly logger = new Logger(TelegramBotService.name);
  private readonly botToken: string;
  private readonly enabled: boolean;
  private readonly linkCodes: Map<string, LinkCode> = new Map();
  private pollingInterval: NodeJS.Timeout | null = null;
  private lastUpdateId = 0;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
  ) {
    this.botToken = this.configService.get<string>('TELEGRAM_BOT_TOKEN') || '';
    this.enabled = this.configService.get<string>('TELEGRAM_ENABLED') === 'true';
  }

  async onModuleInit() {
    if (this.enabled && this.botToken) {
      await this.setupBot();
      this.startPolling();
      this.logger.log('Telegram bot initialized with polling');
    }
  }

  private async setupBot() {
    try {
      // Set bot commands
      const commands = [
        { command: 'start', description: 'Avvia il bot' },
        { command: 'link', description: 'Collega account IT Manager' },
        { command: 'status', description: 'Stato account collegato' },
        { command: 'digest', description: 'Ricevi digest immediato' },
        { command: 'help', description: 'Mostra aiuto' },
      ];

      await fetch(`https://api.telegram.org/bot${this.botToken}/setMyCommands`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commands }),
      });

      this.logger.log('Bot commands configured');
    } catch (error) {
      this.logger.error(`Failed to setup bot: ${error}`);
    }
  }

  private startPolling() {
    // Poll every 2 seconds
    this.pollingInterval = setInterval(async () => {
      try {
        const response = await fetch(
          `https://api.telegram.org/bot${this.botToken}/getUpdates?offset=${this.lastUpdateId + 1}&timeout=1`,
        );
        const data = await response.json();

        if (data.ok && data.result?.length > 0) {
          for (const update of data.result) {
            this.lastUpdateId = update.update_id;
            await this.handleUpdate(update);
          }
        }
      } catch (error) {
        this.logger.error(`Polling error: ${error}`);
      }
    }, 2000);
  }

  async generateLinkCode(userId: string): Promise<string> {
    // Generate random 6-character code
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();

    // Store code with 10-minute expiration
    this.linkCodes.set(code, {
      userId,
      code,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    // Clean up expired codes
    this.cleanupExpiredCodes();

    return code;
  }

  private cleanupExpiredCodes() {
    const now = new Date();
    for (const [code, data] of this.linkCodes.entries()) {
      if (data.expiresAt < now) {
        this.linkCodes.delete(code);
      }
    }
  }

  async handleUpdate(update: TelegramUpdate) {
    if (!update.message?.text) return;

    const chatId = update.message.chat.id.toString();
    const text = update.message.text.trim();
    const firstName = update.message.from.first_name;

    this.logger.debug(`Message from ${chatId}: ${text}`);

    // Handle commands
    if (text.startsWith('/')) {
      const [command, ...args] = text.substring(1).split(' ');
      await this.handleCommand(chatId, command.toLowerCase(), args, firstName);
    }
  }

  private async handleCommand(
    chatId: string,
    command: string,
    args: string[],
    firstName: string,
  ) {
    switch (command) {
      case 'start':
        await this.handleStart(chatId, firstName);
        break;

      case 'link':
        await this.handleLink(chatId, args[0]);
        break;

      case 'status':
        await this.handleStatus(chatId);
        break;

      case 'digest':
        await this.handleDigest(chatId);
        break;

      case 'help':
        await this.handleHelp(chatId);
        break;

      default:
        await this.telegram.sendMessage(
          chatId,
          '❓ Comando non riconosciuto. Usa /help per vedere i comandi disponibili.',
        );
    }
  }

  private async handleStart(chatId: string, firstName: string) {
    const user = await this.findUserByChatId(chatId);

    if (user) {
      await this.telegram.sendMessage(
        chatId,
        `👋 <b>Bentornato ${user.name}!</b>\n\n` +
          `Il tuo account IT Manager è già collegato.\n\n` +
          `Comandi disponibili:\n` +
          `/digest - Ricevi il digest immediato\n` +
          `/status - Verifica stato account\n` +
          `/help - Mostra tutti i comandi`,
      );
    } else {
      await this.telegram.sendMessage(
        chatId,
        `👋 <b>Ciao ${firstName}!</b>\n\n` +
          `Sono il bot di <b>IT Manager Command Center</b>.\n\n` +
          `Per ricevere notifiche e digest, collega il tuo account:\n\n` +
          `1️⃣ Accedi a IT Manager\n` +
          `2️⃣ Vai in Impostazioni → Telegram\n` +
          `3️⃣ Genera un codice di collegamento\n` +
          `4️⃣ Invia qui: <code>/link CODICE</code>\n\n` +
          `Usa /help per vedere tutti i comandi.`,
      );
    }
  }

  private async handleLink(chatId: string, code?: string) {
    if (!code) {
      await this.telegram.sendMessage(
        chatId,
        '⚠️ <b>Codice mancante</b>\n\n' +
          'Uso: <code>/link CODICE</code>\n\n' +
          'Ottieni il codice da IT Manager → Impostazioni → Telegram.',
      );
      return;
    }

    this.cleanupExpiredCodes();
    const linkData = this.linkCodes.get(code.toUpperCase());

    if (!linkData) {
      await this.telegram.sendMessage(
        chatId,
        '❌ <b>Codice non valido o scaduto</b>\n\n' +
          'Genera un nuovo codice da IT Manager.',
      );
      return;
    }

    try {
      // Link the Telegram chat to the user
      const user = await this.prisma.user.update({
        where: { id: linkData.userId },
        data: { telegramChatId: chatId },
      });

      // Remove the used code
      this.linkCodes.delete(code.toUpperCase());

      await this.telegram.sendMessage(
        chatId,
        `✅ <b>Collegamento riuscito!</b>\n\n` +
          `Account collegato: <b>${user.name}</b>\n` +
          `Email: ${user.email}\n\n` +
          `Riceverai:\n` +
          `📅 Digest giornaliero alle 08:30\n` +
          `📆 Digest settimanale ogni lunedì\n` +
          `📊 Digest mensile il 1° del mese\n\n` +
          `Usa /digest per ricevere un digest immediato.`,
      );

      this.logger.log(`User ${user.id} linked Telegram chat ${chatId}`);
    } catch (error) {
      this.logger.error(`Failed to link Telegram: ${error}`);
      await this.telegram.sendMessage(
        chatId,
        '❌ Errore durante il collegamento. Riprova.',
      );
    }
  }

  private async handleStatus(chatId: string) {
    const user = await this.findUserByChatId(chatId);

    if (!user) {
      await this.telegram.sendMessage(
        chatId,
        '❌ <b>Account non collegato</b>\n\n' +
          'Usa /start per le istruzioni di collegamento.',
      );
      return;
    }

    // Get task summary
    const now = new Date();
    const tasks = await this.prisma.task.findMany({
      where: {
        OR: [
          { ownerId: user.id },
          { collaborators: { some: { userId: user.id } } },
        ],
        status: { notIn: ['COMPLETED', 'VERIFIED'] },
      },
    });

    const critical = tasks.filter((t) => t.priority === 'P1_CRITICAL').length;
    const high = tasks.filter((t) => t.priority === 'P2_HIGH').length;
    const overdue = tasks.filter((t) => t.dueDate && t.dueDate < now).length;
    const blocked = tasks.filter((t) => t.status === 'BLOCKED').length;

    await this.telegram.sendMessage(
      chatId,
      `📊 <b>Stato Account</b>\n\n` +
        `👤 <b>${user.name}</b>\n` +
        `📧 ${user.email}\n` +
        `🔐 Ruolo: ${user.role}\n\n` +
        `📋 <b>Riepilogo Task</b>\n` +
        `🔴 Critici: ${critical}\n` +
        `🟠 Alta priorità: ${high}\n` +
        `⏰ Scaduti: ${overdue}\n` +
        `🚧 Bloccati: ${blocked}\n` +
        `📝 Totale attivi: ${tasks.length}`,
    );
  }

  private async handleDigest(chatId: string) {
    const user = await this.findUserByChatId(chatId);

    if (!user) {
      await this.telegram.sendMessage(
        chatId,
        '❌ Account non collegato. Usa /start per collegare.',
      );
      return;
    }

    await this.telegram.sendMessage(chatId, '⏳ Generazione digest in corso...');

    try {
      // Import dynamically to avoid circular dependency
      const { DigestService } = await import('./digest.service');

      const now = new Date();
      const endDate = new Date(now.getTime() + 48 * 60 * 60 * 1000);

      const tasks = await this.prisma.task.findMany({
        where: {
          OR: [
            { ownerId: user.id },
            { collaborators: { some: { userId: user.id } } },
          ],
          status: { notIn: ['COMPLETED', 'VERIFIED'] },
          dueDate: { lte: endDate },
        },
        include: {
          owner: { select: { name: true } },
        },
        orderBy: { priorityScore: 'desc' },
        take: 15,
      });

      const criticalCount = tasks.filter(
        (t) => t.priority === 'P1_CRITICAL' || t.priority === 'P2_HIGH',
      ).length;
      const overdueCount = tasks.filter((t) => t.dueDate && t.dueDate < now).length;
      const blockedCount = tasks.filter((t) => t.status === 'BLOCKED').length;

      const items = tasks.map((task) => ({
        priority: task.priority,
        title: task.title,
        owner: task.owner?.name || 'Non assegnato',
        dueDate: task.dueDate
          ? task.dueDate.toLocaleDateString('it-IT', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            })
          : 'Nessuna scadenza',
        progress: task.progressPercent,
        type: 'task' as const,
      }));

      const message = this.telegram.formatDigestMessage({
        date: now.toLocaleDateString('it-IT', {
          weekday: 'long',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        }),
        criticalCount,
        overdueCount,
        blockedCount,
        items,
      });

      await this.telegram.sendMessage(chatId, message);
    } catch (error) {
      this.logger.error(`Failed to send digest: ${error}`);
      await this.telegram.sendMessage(chatId, '❌ Errore generazione digest.');
    }
  }

  private async handleHelp(chatId: string) {
    await this.telegram.sendMessage(
      chatId,
      `📖 <b>IT Manager Bot - Comandi</b>\n\n` +
        `/start - Avvia il bot e vedi istruzioni\n` +
        `/link CODICE - Collega il tuo account IT Manager\n` +
        `/status - Visualizza stato account e riepilogo task\n` +
        `/digest - Ricevi il digest immediato\n` +
        `/help - Mostra questo messaggio\n\n` +
        `<b>Notifiche automatiche:</b>\n` +
        `📅 Digest giornaliero: 08:30\n` +
        `📆 Digest settimanale: Lunedì 09:00\n` +
        `📊 Digest mensile: 1° del mese 09:00\n\n` +
        `🔗 <b>IT Manager:</b> antoniopedoto.it/itmanager`,
    );
  }

  private async findUserByChatId(chatId: string) {
    return this.prisma.user.findFirst({
      where: { telegramChatId: chatId },
    });
  }
}
