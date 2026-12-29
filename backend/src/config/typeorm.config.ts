import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

type DatabaseEnv = NodeJS.ProcessEnv;

function databaseUser(env: DatabaseEnv): string | undefined {
  return env.DATABASE_USER || undefined;
}

export function typeOrmMongoOptions(env: DatabaseEnv = process.env) {
  const username = databaseUser(env);
  return {
    type: 'mongodb' as const,
    host: env.DATABASE_HOST || '127.0.0.1',
    port: Number(env.DATABASE_PORT || 27017),
    username,
    password: env.DATABASE_PASSWORD || undefined,
    ...(username ? { authSource: 'admin' as const } : {}),
  };
}

export function mongoConnectionUri(env: DatabaseEnv = process.env) {
  const host = env.DATABASE_HOST || '127.0.0.1';
  const port = env.DATABASE_PORT || '27017';
  const username = databaseUser(env);
  if (!username) return `mongodb://${host}:${port}`;
  const password = encodeURIComponent(env.DATABASE_PASSWORD || '');
  return `mongodb://${encodeURIComponent(username)}:${password}@${host}:${port}/?authSource=admin`;
}

const configService: ConfigService = new ConfigService();
const mongo = typeOrmMongoOptions({
  DATABASE_HOST: configService.get<string>('DATABASE_HOST'),
  DATABASE_PORT: configService.get<string>('DATABASE_PORT'),
  DATABASE_USER: configService.get<string>('DATABASE_USER'),
  DATABASE_PASSWORD: configService.get<string>('DATABASE_PASSWORD'),
});

export const typeOrmConfig: TypeOrmModuleOptions = {
  ...mongo,
  database: 'Mathware',
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  retryAttempts: 2,
  retryDelay: 90000,
};
