import type { ReactNode } from 'react'
import Logo from '../../common/Logo/Logo'
import './Header.css'

function Header({ children }: { children?: ReactNode }) {
  return (
    <header className="header">
      <div className="header-brand">
        <Logo size="small" />

        <span className="header-brand-name">
          Chronix
        </span>
      </div>
      {children}
    </header>
  )
}

export default Header