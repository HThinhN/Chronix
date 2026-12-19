import Header from '../components/layout/Header/Header'

export default function ApiStatus({ error, onRetry }: { error?: string; onRetry?: () => void }) {
  return <div className="app workspace">
    <Header />
    <main>
      <section className="workspace-panel" role={error ? 'alert' : 'status'}>
        <h1>{error ? 'Unable to load Chronix' : 'Loading Chronix...'}</h1>
        <p>{error || 'Connecting to the local backend.'}</p>
        {error && <button className="week-action" onClick={onRetry}>Try again</button>}
      </section>
    </main>
  </div>
}
