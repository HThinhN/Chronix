import Button from '../../components/common/Button/Button'
import Logo from '../../components/common/Logo/Logo'
import './FirstLaunch.css'

interface FirstLaunchProps {
  onCreateProfile: () => void
}

function FirstLaunch({ onCreateProfile }: FirstLaunchProps) {
  return (
    <main className="first-launch">
      <section className="welcome-card">
        <div className="welcome-logo">
          <Logo size="large" />
        </div>

        <h1 className="welcome-title">
          Welcome to Chronix.
        </h1>

        <p className="welcome-description">
          Create your first profile to start tracking your learning.
        </p>

        <Button onClick={onCreateProfile}>
          Create profile
        </Button>
      </section>
    </main>
  )
}

export default FirstLaunch