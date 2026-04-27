import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { TelegramController } from './telegram.controller';
import { TelegramService } from './telegram.service';
import { TelegramBotService } from './telegram-bot.service';
import { DigestService } from './digest.service';

@Module({
  providers: [NotificationsService, TelegramService, TelegramBotService, DigestService],
  controllers: [NotificationsController, TelegramController],
  exports: [NotificationsService, TelegramService, TelegramBotService, DigestService],
})
export class NotificationsModule {}
