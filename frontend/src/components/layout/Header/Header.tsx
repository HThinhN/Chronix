import Logo from '../../common/Logo/Logo'
import './Header.css'

function Header() {
  return (
    <header className="header">
      <div className="header-brand">
        <Logo size="small" />

        <span className="header-brand-name">
          Chronix
        </span>
      </div>
    </header>
  )
}

export default Header