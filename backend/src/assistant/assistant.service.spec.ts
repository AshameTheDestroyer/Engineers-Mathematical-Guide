import { ServiceUnavailableException } from '@nestjs/common';
import { AssistantService } from './assistant.service';

describe('AssistantService', () => {
  const original = process.env.AI_KEY;
  afterEach(() => {
    if (original === undefined) delete process.env.AI_KEY;
    else process.env.AI_KEY = original;
    jest.restoreAllMocks();
  });

  it('reports a missing key', async () => {
    delete process.env.AI_KEY;
    await expect(new AssistantService().ask('1+1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('returns the model answer', async () => {
    process.env.AI_KEY = 'test-key';
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '2' }] } }],
        }),
      ),
    );
    await expect(new AssistantService().ask('1+1')).resolves.toEqual({
      answer: '2',
    });
  });
});
