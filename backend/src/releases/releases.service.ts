import { refusalsInArabic } from 'src/refusals/arabic';
import { rememberTitles, Titles } from 'src/refusals/titles';
import { BadRequestException, HttpException, Injectable, Logger, NotFoundException, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ObjectId } from 'mongodb';
import { MongoRepository } from 'typeorm';
import { Chapter } from 'src/chapter/entities/chapter.entity';
import { ChapterService } from 'src/chapter/chapter.service';
import { assertReleasable } from 'src/course/publish-gate';
import { EDITS, moduleName } from 'src/module-edits/direct-edits';
import { ModuleEditsService } from 'src/module-edits/module-edits.service';
import { alone } from 'src/utils/barrier';
import { collectionOf } from 'src/utils/collections';
import { toObjectId } from 'src/utils/object-id';
import { RELEASES } from './schedules';

/** How often due releases are looked for. */
const EVERY = 5000;
/** A release that hit a temporary error waits this long, and gives up after these tries. */
const RETRY = 60_000;
const TRIES = 5;

type Schedule = {
  _id: string;
  chapterId: string;
  courseId: string;
  target: 'module' | 'edits';
  /** The set of draft edits this schedule belongs to. */
  opened?: string;
  at: Date;
  state: 'pending' | 'failed';
  reasons?: string[];
  reasonsAr?: string[];
  /** Temporary errors so far, and the earliest time of the next try. */
  tries?: number;
  retryAt?: Date;
  /** Names this version of the schedule. */
  version: string;
};

const newVersion = () => new ObjectId().toHexString();

@Injectable()
export class ReleasesService implements OnApplicationBootstrap, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    @InjectRepository(Chapter) private repo: MongoRepository<Chapter>,
    private chapters: ChapterService,
    private edits: ModuleEditsService,
  ) {}

  private in(name: string): any {
    return collectionOf(this.repo, name);
  }

  onApplicationBootstrap() {
    this.timer = setInterval(() => void this.tick(), EVERY);
    this.timer.unref?.();
    // Catches up on whatever fell due while the server was down.
    setImmediate(() => void this.tick());
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.releaseDue();
    } catch (error) {
      Logger.error(`Scheduled releases will be retried: ${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }

  private show({ chapterId, target, at, state, reasons, reasonsAr, retryAt }: Schedule, arabic = false) {
    const why = reasons ?? [];
    return { chapterId, target, at, state, ...(retryAt ? { retryAt } : {}), reasons: arabic && why.length ? (reasonsAr ?? refusalsInArabic(why, 400)) : why };
  }

  /** What about this module can still be released. */
  private async targetOf(chapterId: string) {
    const chapter = await this.in('chapters').findOne({ _id: new ObjectId(chapterId) });
    if (!chapter) return undefined;
    if (chapter.draft === true) return { chapter, target: 'module' as const, opened: '' };
    const edits = await this.in(EDITS).findOne({ _id: chapterId });
    return edits ? { chapter, target: 'edits' as const, opened: (edits.opened ?? '') as string } : undefined;
  }

  private async current(schedule: Schedule) {
    const found = await this.targetOf(schedule.chapterId);
    if (!found || found.target !== schedule.target || found.opened !== (schedule.opened ?? '')) {
      await this.in(RELEASES).deleteOne({ _id: schedule._id, version: schedule.version });
      return false;
    }
    return true;
  }

  async list(courseId: string, arabic = false) {
    const all: Schedule[] = await this.in(RELEASES).find({ courseId }).toArray();
    const kept: Schedule[] = [];
    for (const schedule of all) if (await this.current(schedule)) kept.push(schedule);
    return kept.map((s) => this.show(s, arabic));
  }

  /** Sets or moves the time at which a draft module or its draft edits go live. */
  async schedule(id: string, when: unknown, now = new Date()) {
    const chapterId = toObjectId(id).toHexString();
    return alone(async () => {
      const chapter = await this.in('chapters').findOne({ _id: new ObjectId(chapterId) });
      if (!chapter) throw new NotFoundException('There is No Document');
      const name = moduleName(chapter.title);
      const course = await this.in('courses').findOne({ _id: new ObjectId(chapter.courseId) });
      if (course?.published !== true) throw new BadRequestException(`Module "${name}" can only be scheduled in a published course.`);
      const found = await this.targetOf(chapterId);
      if (!found) throw new BadRequestException(`Module "${name}" has no draft to schedule.`);
      const at = typeof when === 'string' ? new Date(when) : new Date(NaN);
      if (!(at.getTime() > now.getTime())) throw new BadRequestException(`Choose a future date and time to release module "${name}".`);

      if (found.target === 'edits') await this.edits.check(await this.edits.find(chapterId));
      else await assertReleasable(this.repo, chapterId);

      const schedule: Schedule = { _id: chapterId, chapterId, courseId: chapter.courseId, target: found.target, opened: found.opened, at, state: 'pending', version: newVersion() };
      if ((await this.in(RELEASES).replaceOne({ _id: chapterId }, schedule)).matchedCount === 0) await this.in(RELEASES).insertOne(schedule);
      return this.show(schedule);
    });
  }

  async cancel(id: string) {
    const chapterId = toObjectId(id).toHexString();
    await alone(() => this.in(RELEASES).deleteOne({ _id: chapterId }));
    return true;
  }

  /** Releases through the usual path ahead of the planned time. */
  async releaseNow(id: string) {
    const chapterId = toObjectId(id).toHexString();
    const done = await alone(async () => {
      const found = await this.targetOf(chapterId);
      if (found?.target === 'edits') return await this.edits.apply(chapterId);
      return await this.chapters.release(chapterId);
    });
    return done;
  }

  async releaseDue(now = new Date()) {
    const pending: Schedule[] = await this.in(RELEASES).find({ state: 'pending' }).toArray();
    for (const schedule of pending) {
      if (new Date(schedule.at).getTime() > now.getTime()) continue;
      if (schedule.retryAt && new Date(schedule.retryAt).getTime() > now.getTime()) continue;
      try {
        await alone(() => this.release(schedule, now));
      } catch (error) {
        Logger.error(`A scheduled release will be retried: ${(error as Error).message}`);
      }
    }
  }

  private async release({ _id, version }: Schedule, now: Date) {
    // Cancelled, moved or already handled since it was found.
    const schedule: Schedule | null = await this.in(RELEASES).findOne({ _id, version, state: 'pending' });
    if (!schedule || !(await this.current(schedule))) return;
    const course = await this.in('courses').findOne({ _id: new ObjectId(schedule.courseId) });
    if (course?.published !== true) {
      await this.in(RELEASES).deleteOne({ _id, version });
      return;
    }
    const titles: Titles = new Map();
    try {
      // Releasing removes the schedule. A schedule left by a crash finds its target released and goes.
      await rememberTitles(titles, async () => {
        if (schedule.target === 'edits') await this.edits.apply(_id);
        else await this.chapters.release(_id);
      });
    } catch (error) {
      const refused = error instanceof HttpException && error.getStatus() === 400;
      const tries = (schedule.tries ?? 0) + 1;
      if (!refused && tries < TRIES) {
        // Something temporary, such as the database. Try again in a minute.
        Logger.error(`A scheduled release will be retried: ${(error as Error).message}`);
        await this.in(RELEASES).updateOne({ _id, version }, { $set: { tries, retryAt: new Date(now.getTime() + RETRY) } });
        return;
      }
      const body: any = refused ? (error as HttpException).getResponse() : null;
      const reasons: string[] = refused
        ? [body.message ?? body].flat().map(String)
        : [`The release failed ${tries} times. The last error: ${(error as Error).message}`];
      await this.in(RELEASES).updateOne({ _id, version }, { $set: { state: 'failed', reasons, reasonsAr: refusalsInArabic(reasons, 400, titles), version: newVersion() }, $unset: { retryAt: '' } });
    }
  }
}
