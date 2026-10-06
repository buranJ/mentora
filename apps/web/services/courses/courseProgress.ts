export type TrailStep = {
  activity_id?: number
  complete?: boolean
}

export function countCompletedSteps(steps: TrailStep[] | null | undefined): number {
  return steps?.filter((step) => step.complete === true).length ?? 0
}

export function isActivityCompleted(steps: TrailStep[] | null | undefined, activityId: number): boolean {
  return steps?.some((step) => step.activity_id === activityId && step.complete === true) ?? false
}

export function findCourseRun<TRun extends { course?: { course_uuid?: string }; steps?: TrailStep[] }>(
  runs: TRun[] | null | undefined,
  courseUuid: string | null | undefined,
): TRun | undefined {
  if (!courseUuid) return undefined
  return runs?.find((run) => run.course?.course_uuid === courseUuid)
}

export function findNextIncompleteActivity(
  course: { chapters?: Array<{ activities?: Array<{ id: number; activity_uuid: string; name: string }> }> } | null | undefined,
  steps: TrailStep[] | null | undefined,
) {
  return course?.chapters?.flatMap((chapter) => chapter.activities ?? [])
    .find((activity) => !isActivityCompleted(steps, activity.id))
}
