import chronixLogo from '../../../assets/images/chronix-logo.svg'
import './Logo.css'

interface LogoProps {
  size?: 'small' | 'medium' | 'large'
}

function Logo({ size = 'medium' }: LogoProps) {
  return (
    <img
      src={chronixLogo}
      alt="Chronix"
      className={`chronix-logo chronix-logo--${size}`}
    />
  )
}

export default Logo