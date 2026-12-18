import React from 'react'
import { BookCopy, SquareLibrary, Signpost, Headphones } from 'lucide-react'
import { ChalkboardSimple, Cube } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

interface TypeOfContentTitleProps {
  title: string
  type: 'col' | 'cou' | 'tra' | 'pod' | 'board' | 'pg' | string
}

function TypeOfContentTitle({ title, type }: TypeOfContentTitleProps) {
  const { t } = useTranslation()

  const getIcon = () => {
    switch (type) {
      case 'col':
        return <SquareLibrary className="w-4 h-4 text-black" />
      case 'cou':
        return <BookCopy className="w-4 h-4 text-black" />
      case 'tra':
        return <Signpost className="w-4 h-4 text-black" />
      case 'pod':
        return <Headphones className="w-4 h-4 text-black" />
      case 'board':
        return <ChalkboardSimple size={16} className="text-black" weight="fill" />
      case 'pg':
        return <Cube size={16} className="text-black" weight="fill" />
      default:
        return null
    }
  }

  return (
    <div className="mentora-section-title flex min-w-0 items-center gap-3 my-5 group cursor-default">
      <div className="flex shrink-0 items-center justify-center w-10 h-10 rounded-full bg-[var(--mentora-surface)] border border-[var(--mentora-line)]">
        {getIcon()}
      </div>
      <h1 className="mentora-display min-w-0 text-[1.5rem] sm:text-3xl text-[var(--mentora-ink)]">
        {title}
      </h1>
    </div>
  )
}

export default TypeOfContentTitle
