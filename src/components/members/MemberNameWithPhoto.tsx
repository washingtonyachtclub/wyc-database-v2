import { MemberPhotoPreview } from '@/components/members/MemberPhotoPreview'
import { MemberAvatar } from '@/components/members/MemberAvatar'

export function MemberNameWithPhoto({
  wycNumber,
  memberName,
  photoVersion,
}: {
  wycNumber: number
  memberName: string
  photoVersion: string
}) {
  const photo = { id: wycNumber, name: memberName, version: photoVersion }
  return (
    <span className="flex items-center gap-3">
      <MemberPhotoPreview {...photo}>
        <MemberAvatar {...photo} className="size-14 text-base" />
      </MemberPhotoPreview>
      {memberName}
    </span>
  )
}
