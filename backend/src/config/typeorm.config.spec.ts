import { mongoConnectionUri, typeOrmConfig, typeOrmMongoOptions } from './typeorm.config';

describe('database auth', () => {
  it('keeps local host and port when no database user is set', () => {
    const env = { DATABASE_HOST: '127.0.0.1', DATABASE_PORT: '27017', DATABASE_USER: '' };
    expect(typeOrmMongoOptions(env)).toMatchObject({
      host: '127.0.0.1',
      port: 27017,
      username: undefined,
    });
    expect(typeOrmMongoOptions(env)).not.toHaveProperty('authSource');
    expect(mongoConnectionUri(env)).toBe('mongodb://127.0.0.1:27017');
  });

  it('uses authSource=admin when DATABASE_USER is set', () => {
    const env = {
      DATABASE_HOST: 'proxy.example',
      DATABASE_PORT: '12345',
      DATABASE_USER: 'mongo',
      DATABASE_PASSWORD: 'secret',
    };
    expect(typeOrmMongoOptions(env)).toMatchObject({
      host: 'proxy.example',
      port: 12345,
      username: 'mongo',
      password: 'secret',
      authSource: 'admin',
    });
    expect(mongoConnectionUri(env)).toBe(
      'mongodb://mongo:secret@proxy.example:12345/?authSource=admin',
    );
  });

  it('retries the first database connection once after a wake delay', () => {
    expect(typeOrmConfig.retryAttempts).toBe(2);
    expect(typeOrmConfig.retryDelay).toBeGreaterThanOrEqual(90000);
  });
});
