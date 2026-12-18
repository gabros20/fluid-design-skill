import card from '../src/components/Card.module.css'

export default function Home() {
  return (
    <main className="fluid-page">
      <section data-fluid-fit className="hero box-border grid min-h-fluid-screen content-center gap-gap">
        <h1 className="m-0 text-display leading-none">Drawn at the frame</h1>
        <p className="text-body">Body copy set in the copy role.</p>
      </section>
      <section className="grid gap-gap py-section fluid-desktop:grid-cols-3">
        {['One', 'Two', 'Three'].map((t) => (
          <article key={t} className={card.card}>
            <h3 className="m-0 text-body">{t}</h3>
            <p className="text-body">Card copy.</p>
          </article>
        ))}
      </section>
    </main>
  )
}
