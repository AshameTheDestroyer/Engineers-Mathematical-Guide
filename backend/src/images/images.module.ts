import {
  BadRequestException,
  Controller,
  Get,
  Module,
  Param,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation } from '@nestjs/swagger';
import { Response } from 'express';
import { AdminOnly } from 'src/auth/access';
import { multerConfig, sendUpload } from 'src/config/multer.config';

@Controller('images')
export class ImagesController {
  @Get(':filename')
  @ApiOperation({ summary: 'Get An Image' })
  get(@Param('filename') filename: string, @Res() res: Response) {
    return sendUpload(filename, res);
  }

  @Post()
  @AdminOnly()
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload An Image' })
  @UseInterceptors(FileInterceptor('image', multerConfig))
  upload(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('An image file is required');
    return { filename: file.filename };
  }
}

@Module({ controllers: [ImagesController] })
export class ImagesModule {}
