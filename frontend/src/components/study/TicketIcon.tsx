const paths = {
  add: 'M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17',
  edit: 'M3 21L4 15L17 2L22 7L9 20ZM14 5L19 10M4 15L9 20',
  delete: 'M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M10 10V17M14 10V17',
}

export default function TicketIcon({ action }: { action: keyof typeof paths }) {
  return <svg className="ticket-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d={paths[action]} />
  </svg>
}
