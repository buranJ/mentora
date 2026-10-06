type CourseAuthor = {
  user?: { id?: number | string }
  authorship?: string
  authorship_status?: string
}

type CourseRights = {
  action_update?: boolean
  action_update_own?: boolean
}

export function canManageCourse(
  course: { authors?: CourseAuthor[] },
  userId: number | string | undefined,
  rights: CourseRights | null | undefined,
): boolean {
  if (rights?.action_update === true) return true
  if (rights?.action_update_own !== true || userId === undefined) return false
  return course.authors?.some((author) =>
    String(author.user?.id) === String(userId) &&
    author.authorship_status === 'ACTIVE' &&
    ['CREATOR', 'MAINTAINER', 'CONTRIBUTOR'].includes(author.authorship ?? ''),
  ) ?? false
}
