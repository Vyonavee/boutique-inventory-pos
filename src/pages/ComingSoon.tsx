import { PageHeader } from '../components/PageHeader'

export function ComingSoon({
  title,
  intro,
  note,
}: {
  title: string
  intro: string
  note: string
}) {
  return (
    <>
      <PageHeader title={title} intro={intro} />
      <section className="empty">
        <p className="empty-title">This screen is built in a later step</p>
        <p>{note}</p>
      </section>
    </>
  )
}
