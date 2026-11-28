import { addPet, PET_BURST_MS, PETS_FOR_FLIP } from './pets';

describe('addPet', () => {
  it('flips on the fifth quick pet and starts counting again', () => {
    let recent: number[] = [];
    let flips = 0;
    for (let i = 0; i < PETS_FOR_FLIP; i++) {
      const next = addPet(recent, i * 200);
      recent = next.recent;
      if (next.flip) flips++;
    }
    expect(flips).toBe(1);
    expect(recent).toEqual([]);
  });

  it('forgets pets that are too far apart', () => {
    let recent: number[] = [];
    for (let i = 0; i < PETS_FOR_FLIP; i++) {
      const next = addPet(recent, i * PET_BURST_MS);
      expect(next.flip).toBe(false);
      recent = next.recent;
    }
    expect(recent).toHaveLength(1);
  });
});
