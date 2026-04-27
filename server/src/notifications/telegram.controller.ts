import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Delete,
  Logger,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { TelegramService } from './telegram.service';
import { TelegramBotService } from './telegram-bot.service';
import { PrismaService } from '../database/prisma.service';
import { DigestService } from './digest.service';

@ApiTags('telegram')
@Controller('telegram')
export class TelegramController {
  private readonly logger = new Logger(TelegramController.name);

  constructor(
    private readonly telegram: TelegramService,
    private readonly bot: TelegramBotService,
    private readonly prisma: PrismaService,
    private readonly digest: DigestService,
  ) {}

  @Post('link')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate Telegram linking code' })
  async generateLinkCode(@CurrentUser('id') userId: string) {
    const code = await this.bot.generateLinkCode(userId);
    return {
      code,
      message: `Invia questo messaggio al bot Telegram: /link ${code}`,
      botUsername: 'ITManagerBot',
      expiresIn: '10 minuti',
    };
  }

  @Delete('link')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Unlink Telegram account' })
  async unlinkTelegram(@CurrentUser('id') userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { telegramChatId: null },
    });
    return { message: 'Telegram scollegato con successo' };
  }

  @Get('status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Check Telegram linking status' })
  async getStatus(@CurrentUser('id') userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { telegramChatId: true },
    });

    return {
      linked: !!user?.telegramChatId,
      chatId: user?.telegramChatId ? '***' + user.telegramChatId.slice(-4) : null,
    };
  }

  @Post('test')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send test message to linked Telegram' })
  async sendTestMessage(@CurrentUser('id') userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { telegramChatId: true, name: true },
    });

    if (!user?.telegramChatId) {
      return { success: false, message: 'Telegram non collegato' };
    }

    const success = await this.telegram.sendMessage(
      user.telegramChatId,
      `✅ <b>Test riuscito!</b>\n\nCiao ${user.name}, il tuo account IT Manager è collegato correttamente a Telegram.\n\nRiceverai i digest automatici secondo le tue preferenze.`,
    );

    return {
      success,
      message: success ? 'Messaggio inviato' : 'Errore invio messaggio',
    };
  }

  @Post('digest')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Request immediate digest' })
  async requestDigest(@CurrentUser('id') userId: string) {
    return this.digest.sendManualDigest(userId);
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Telegram bot webhook endpoint' })
  async handleWebhook(@Body() update: any) {
    this.logger.debug(`Received Telegram update: ${JSON.stringify(update)}`);

    try {
      await this.bot.handleUpdate(update);
    } catch (error) {
      this.logger.error(`Error handling Telegram update: ${error}`);
    }

    return { ok: true };
  }
}
