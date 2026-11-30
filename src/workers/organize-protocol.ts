import type { OrganizeResult, OrganizeSlot, OrganizeStage } from '../lib/pdf/organize';
import type { WorkerReply } from './useWorkerJob';

export interface OrganizeWorkerRequest {
  files: File[];
  slots: OrganizeSlot[];
}

export type OrganizeDone = OrganizeResult;

export type OrganizeReply = WorkerReply<OrganizeStage, OrganizeDone>;
