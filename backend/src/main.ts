import { REFUSAL_HEADER, RefusalFilter, TitlesInterceptor } from './refusals/refusal-language';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setUpSwagger } from './utils/swagger';
import { ValidationPipe } from '@nestjs/common';
import { BarrierInterceptor } from './utils/barrier';
import { LANGUAGE_HEADER, LocalizeInterceptor } from './utils/localize';

async function bootstrap() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be set in backend/.env');
  }
  const app = await NestFactory.create(AppModule, {
    rawBody: true,
    bodyParser: true,
  });
  const frontend = process.env.FRONT_END_DOMAINE;
  app.enableCors({
    origin: frontend ? new URL(frontend).origin : 'http://localhost:5173',
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', LANGUAGE_HEADER, REFUSAL_HEADER],
  });
  setUpSwagger(app);
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.useGlobalInterceptors(new LocalizeInterceptor(), new TitlesInterceptor(), new BarrierInterceptor());
  app.useGlobalFilters(new RefusalFilter(app.getHttpAdapter()));
  await app.listen(Number(process.env.PORT || 5000));
}
void bootstrap();
