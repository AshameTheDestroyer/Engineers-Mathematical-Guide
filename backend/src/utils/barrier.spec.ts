import { EventEmitter } from 'events';
import { firstValueFrom, Observable, of } from 'rxjs';
import { alone, BarrierInterceptor, share } from './barrier';

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const within = <T>(work: Promise<T>, ms = 500) =>
  Promise.race([work.then(() => 'answered'), pause(ms).then(() => 'waiting')]);

function request(path: string) {
  const req = Object.assign(new EventEmitter(), { path, readableAborted: false, destroyed: false });
  const res = Object.assign(new EventEmitter(), { writableEnded: false });
  return { req, res };
}

function run(path: string, handler: () => Promise<unknown>) {
  const { req, res } = request(path);
  const context = { switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }) } as any;
  const answer = firstValueFrom(new BarrierInterceptor().intercept(context, { handle: () => new Observable((s) => void handler().then((v) => { s.next(v); s.complete(); })) }), { defaultValue: undefined });
  return { req, res, answer, close: () => res.emit('close') };
}

describe('the request barrier', () => {
  it('gives the turn back when the client leaves before the handler ends', async () => {
    let finish!: () => void;
    const slow = run('/courses', () => new Promise((resolve) => (finish = () => resolve('late'))));
    await pause(10);
    slow.close();
    expect(await within(alone(async () => 'draft'))).toBe('answered');
    finish();
    await pause(10);
    // The late end of the abandoned request does not release a turn twice.
    let release!: () => void;
    const held = alone(() => new Promise((resolve) => (release = () => resolve(1))));
    await pause(10);
    expect(await within(alone(async () => 'copy'))).toBe('waiting');
    release();
    await held;
    expect(await within(share(async () => of(1)))).toBe('answered');
  });

  it('skips a request whose client left while it waited', async () => {
    let release!: () => void;
    const held = alone(() => new Promise((resolve) => (release = () => resolve(1))));
    await pause(10);
    let ran = false;
    const waiting = run('/chapters/1', async () => (ran = true));
    await pause(10);
    waiting.close();
    release();
    await held;
    expect(await waiting.answer).toBeUndefined();
    expect(ran).toBe(false);
    expect(await within(alone(async () => 'release'))).toBe('answered');
  });

  it('still handles a request whose body was already read', async () => {
    const { req, res } = request('/user-enrolled-courses');
    req.destroyed = true;
    let ran = false;
    const context = { switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }) } as any;
    const answer = firstValueFrom(new BarrierInterceptor().intercept(context, { handle: () => new Observable((s) => { ran = true; s.next('enrolled'); s.complete(); }) }), { defaultValue: undefined });
    expect(await answer).toBe('enrolled');
    expect(ran).toBe(true);
  });

  it('keeps the turn until a finished response has been sent', async () => {
    let finish!: () => void;
    const normal = run('/lessons/1', () => new Promise((resolve) => (finish = () => resolve('ok'))));
    await pause(10);
    normal.res.writableEnded = true;
    normal.close();
    expect(await within(alone(async () => 'x'))).toBe('waiting');
    finish();
    expect(await normal.answer).toBe('ok');
    expect(await within(alone(async () => 'x'))).toBe('answered');
  });
});
