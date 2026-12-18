'use client'
import { useTranslation } from 'react-i18next'

interface NewCourseButtonProps {
  disabled?: boolean
}

function NewCourseButton({ disabled = false }: NewCourseButtonProps) {
  const { t } = useTranslation()
  return (
    <div
      className={`mentora-btn mentora-btn--primary !min-h-10 !px-4 !py-2 my-auto text-sm ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <div>{t('courses.new_course')} </div>
      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 text-sm leading-none">+</div>
    </div>
  )
}

export default NewCourseButton
