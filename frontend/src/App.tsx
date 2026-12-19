import ApiSession from './ApiSession'
import DemoSession from './DemoSession'

const demo = new URLSearchParams(window.location.search).get('demo')
const demos = ['archive', 'create-archive', 'menu', 'login', 'profile', 'history']

export default function App() {
  // Only explicit preview URLs use mock records; normal startup never accesses legacy storage.
  return demo && demos.includes(demo) ? <DemoSession /> : <ApiSession />
}
