import { CallHandler, Logger, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AsyncLocalStorage } from 'async_hooks';
import { lastValueFrom, Observable } from 'rxjs';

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

/** Waits for a turn. Resolves false when the request left before getting one. */
function enter(alone: boolean, request?: Request, response?: Response) {
  return new Promise<boolean>((resolve) => {
    const waiter = { alone, go: () => resolve(true), cancel: () => resolve(false) };
    if (request && response) {
      const leave = () => {
        const at = waiting.indexOf(waiter);
        if (at < 0 || response.writableEnded) return;
        waiting.splice(at, 1);
        waiter.cancel();
      };
      // A request aborted while its body was read. A finished body can mark the request destroyed while the client is still waiting.
      if (request.readableAborted) return resolve(false);
      request.once('aborted', leave);
      response.once('close', () => !response.writableEnded && leave());
    }
    waiting.push(waiter);
    wake();
  });
}

export async function share<T>(work: () => Promise<T>, request?: Request, response?: Response): Promise<T | undefined> {
  if (!(await enter(false, request, response))) return undefined;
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
  } else if (turn) {
    // The request left while its handler was running.
    return undefined as T;
  }
  await enter(true);
  const held = { open: true };
  try {
    return await holding.run(held, work);
  } finally {
    held.open = false;
    exclusive = false;
    wake();
    if (stepped && !owed && turn.open) {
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
    const request: Request = context.switchToHttp().getRequest();
    const response: Response = context.switchToHttp().getResponse();
    const path: string = request.path ?? '';
    // Only routes that read or change course content and progress take part.
    if (!CONTENT.test(path) || path.includes('/images/')) return next.handle();
    return new Observable((subscriber) => {
      let turn: Turn | undefined;
      const leave = () => {
        // The handler may still be finishing; it must not give the turn back twice or step back in.
        if (!turn?.inside || turn.open === false) return;
        turn.open = false;
        turn.inside = false;
        shared--;
        wake();
      };
      response.once('close', () => !response.writableEnded && leave());
      share(async () => {
        turn = turns.getStore();
        return await lastValueFrom(next.handle(), { defaultValue: undefined });
      }, request, response).then(
        (value) => {
          subscriber.next(value);
          subscriber.complete();
        },
        (error) => subscriber.error(error),
      );
    });
  }
}
