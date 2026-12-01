import type { PackedShots, PageShot, ShotStage } from '../lib/pdf/pack-images';
import type { WorkerReply } from './useWorkerJob';

export interface ShotsWorkerRequest {
  shots: PageShot[];
  zipName: string;
}

export type ShotsDone = PackedShots;

export type ShotsReply = WorkerReply<ShotStage, ShotsDone>;
