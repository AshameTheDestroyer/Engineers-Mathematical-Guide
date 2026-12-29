import { CallHandler, Logger, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';
import { from, lastValueFrom, Observable } from 'rxjs';

/**
 * Lets one change to several documents happen while no other request is being handled.
 * It covers all requests served by this process.
 */
type Turn = { open: boolean; inside: boolean };
const turns = new AsyncLocalStorage<Turn>();
const holding = new AsyncLocalStorage<{ open: boolean }>();
let shared = 0;
let exclusive = false;
/** Undoing that must succeed before anyone else goes on. */
let owed: (() => Promise<void>) | undefined;
const waiting: { alone: boolean; go: () => void }[] = [];

function wake() {
  while (waiting.length && !exclusive) {
    const next = waiting[0];
    if (owed || (next.alone && shared > 0)) return;
    waiting.shift();
    if (next.alone) exclusive = true;
    else shared++;
    next.go();
  }
}

function enter(alone: boolean) {
  return new Promise<void>((go) => {
    waiting.push({ alone, go });
    wake();
  });
}

export async function share<T>(work: () => Promise<T>): Promise<T> {
  await enter(false);
  const turn = { open: true, inside: true };
  try {
    return await turns.run(turn, work);
  } finally {
    turn.open = false;
    if (turn.inside) {
      shared--;
      wake();
    }
  }
}

/** Runs work alone. Called from a shared turn, it steps out of that turn first. */
export async function alone<T>(work: () => Promise<T>): Promise<T> {
  if (holding.getStore()?.open) return await work();
  const turn = turns.getStore();
  const stepped = turn?.open && turn.inside;
  if (stepped) {
    turn.inside = false;
    shared--;
  }
  await enter(true);
  const held = { open: true };
  try {
    return await holding.run(held, work);
  } finally {
    held.open = false;
    exclusive = false;
    wake();
    if (stepped && !owed) {
      await enter(false);
      turn.inside = true;
    }
  }
}

export async function repair(undo: () => Promise<void>, delay = 2000) {
  try {
    await undo();
  } catch (error) {
    Logger.error(`Undoing a failed change will be retried: ${(error as Error).message}`);
    owed = undo;
    const retry = () => setTimeout(async () => {
      try {
        await undo();
        owed = undefined;
        wake();
      } catch {
        retry();
      }
    }, delay).unref?.();
    retry();
  }
}

const CONTENT = /^\/(courses|chapters|lessons|questions|user-enrolled-courses|module-edits|releases|statistics|learning-tracks|user-bookmarked-courses|courses-tags)(\/|$)/i;

@Injectable()
export class BarrierInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const path: string = context.switchToHttp().getRequest().path ?? '';
    // Only routes that read or change course content and progress take part.
    if (!CONTENT.test(path) || path.includes('/images/')) return next.handle();
    return from(share(() => lastValueFrom(next.handle(), { defaultValue: undefined })));
  }
}
