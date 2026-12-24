// src/lib/contexts/progress/application/get-personal-records.use-case.ts
//
// Use case: the best set of each exercise the user has done in completed workouts (DR-0020).

import { computeRecords, type PersonalRecord } from '../domain/personal-records';
import { type ProgressRepository } from '../domain/ports/ProgressRepository';

export class GetPersonalRecordsUseCase {
  constructor(private readonly progressRepository: ProgressRepository) {}

  async execute(input: { userId: string; timeZone?: string }): Promise<PersonalRecord[]> {
    return computeRecords(await this.progressRepository.getRecordCandidates(input.userId), input.timeZone);
  }
}
