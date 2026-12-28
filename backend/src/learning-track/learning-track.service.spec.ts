import { ObjectId } from 'mongodb';
import { LearningTrackService } from './learning-track.service';

describe('LearningTrackService', () => {
  const userId = new ObjectId();
  const first = new ObjectId();
  const second = new ObjectId();

  function setup(specialization: string | null) {
    const repo = {
      findOneBy: jest.fn(async ({ _id }) => ({ id: _id })),
      updateOne: jest.fn(async () => ({})),
    };
    const users = {
      findOneById: jest.fn(async () => ({ specialization })),
      setSpecialization: jest.fn(async (_id, value) => ({
        specialization: value,
      })),
    };
    const service = new LearningTrackService(
      repo as any,
      {} as any,
      users as any,
    );
    return { repo, users, service };
  }

  it('moves the user and the counts to the new track', async () => {
    const { repo, service } = setup(first.toHexString());
    const user = await service.specialize(second.toHexString(), userId);
    expect(user.specialization).toBe(second.toHexString());
    expect(repo.updateOne).toHaveBeenCalledWith(
      { _id: first },
      { $inc: { specializedCount: -1 } },
    );
    expect(repo.updateOne).toHaveBeenCalledWith(
      { _id: second },
      { $inc: { specializedCount: 1 } },
    );
  });

  it('does not count the same specialization twice', async () => {
    const { repo, users, service } = setup(first.toHexString());
    await service.specialize(first.toHexString(), userId);
    expect(users.setSpecialization).not.toHaveBeenCalled();
    expect(repo.updateOne).not.toHaveBeenCalled();
  });

  it('only leaves the track the user is in', async () => {
    const { users, service } = setup(first.toHexString());
    await service.despecialize(second.toHexString(), userId);
    expect(users.setSpecialization).not.toHaveBeenCalled();
    const user = await service.despecialize(first.toHexString(), userId);
    expect(user.specialization).toBeNull();
  });
});
