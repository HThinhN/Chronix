import Header from './components/layout/Header/Header'
import FirstLaunch from './pages/FirstLaunch/FirstLaunch'
import './App.css'

function App() {
  function handleCreateProfile() {
    alert('Navigate to Register page')
  }

  return (
    <div className="app">
      <Header />

      <FirstLaunch onCreateProfile={handleCreateProfile} />
    </div>
  )
}

export default App