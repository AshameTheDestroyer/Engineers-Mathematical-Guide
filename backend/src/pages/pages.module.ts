import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
} from '@nestjs/common';
import { ApiOperation, ApiProperty } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import { IsNotEmpty, ValidateNested } from 'class-validator';
import { AdminOnly } from 'src/auth/access';
import { LocalString } from 'src/utils/local-string';
import { MongoRepository } from 'typeorm';
import { Page } from './entities/page.entity';

export const DEFAULT_PAGES: Record<string, LocalString> = {
  about: { en: 'About', ar: 'حَوْل' },
  'contact-us': { en: 'Contact Us', ar: 'تَواصَل مَعَنا' },
  help: { en: 'Help', ar: 'مُساعَدة' },
  references: { en: 'References', ar: 'المَراجِع' },
};

export class UpdatePageDto {
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => LocalString)
  @ApiProperty({ type: LocalString })
  content: LocalString;
}

@Injectable()
export class PagesService {
  constructor(@InjectRepository(Page) private pageRepo: MongoRepository<Page>) {}

  async findOne(slug: string) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_PAGES, slug)) {
      throw new NotFoundException('There is No Page Like That');
    }
    const page = await this.pageRepo.findOneBy({ slug });
    return { slug, content: page?.content ?? DEFAULT_PAGES[slug] };
  }

  async findAll() {
    return await Promise.all(Object.keys(DEFAULT_PAGES).map((slug) => this.findOne(slug)));
  }

  async update(slug: string, dto: UpdatePageDto) {
    await this.findOne(slug);
    const content = { en: dto.content.en ?? '', ar: dto.content.ar ?? '' };
    await this.pageRepo.updateOne({ slug }, { $set: { slug, content } }, { upsert: true });
    return { slug, content };
  }
}

@Controller('pages')
export class PagesController {
  constructor(private readonly pagesService: PagesService) {}

  @Get()
  @ApiOperation({ summary: 'Find Website Pages' })
  async findAll() {
    return await this.pagesService.findAll();
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Find Website Page' })
  async findOne(@Param('slug') slug: string) {
    return await this.pagesService.findOne(slug);
  }

  @Patch(':slug')
  @AdminOnly()
  @ApiOperation({ summary: 'Update Website Page' })
  async update(@Param('slug') slug: string, @Body() dto: UpdatePageDto) {
    return await this.pagesService.update(slug, dto);
  }
}

@Module({
  controllers: [PagesController],
  providers: [PagesService],
  imports: [TypeOrmModule.forFeature([Page])],
})
export class PagesModule {}
