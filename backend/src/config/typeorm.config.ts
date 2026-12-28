import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
const configService: ConfigService = new ConfigService();

export const typeOrmConfig: TypeOrmModuleOptions = {
  type: 'mongodb',
  host: configService.get<string>('DATABASE_HOST') || '127.0.0.1',
  port: Number(configService.get<string>('DATABASE_PORT') || 27017),
  username: configService.get<string>('DATABASE_USER') || undefined,
  password: configService.get<string>('DATABASE_PASSWORD') || undefined,
  database: 'Mathware',
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
};
