import StudentAssignmentsPage from '@components/Homework/StudentAssignmentsPage'

export default async function AssignmentsPage({ params }: { params: Promise<{ orgslug: string }> }) {
  const { orgslug } = await params
  return <StudentAssignmentsPage orgslug={orgslug} />
}
