export type Status = 'ACTIVE' | 'DEAD' | 'DELETED'
export type Decimal = string | number

export interface AccountDto {
  id: number
  name: string
  avatar: string
  status: Status
  deletedOn: string | null
}

export interface RangeInput { startDate: string; endDate: string }
export interface ArchiveDto extends RangeInput { id: number; completed: boolean }
export interface WeekDto extends RangeInput { id: number; weekNumber: number; closed: boolean }
export interface DateDto { id: number; studyDate: string }
export interface TicketDto { id: number; name: string; hours: Decimal }
export interface DayDto { date: DateDto; tickets: TicketDto[] }
export interface TransactionDto {
  id: number
  archiveId: number | null
  weekId: number | null
  kind: 'ARCHIVE_CREDIT' | 'WEEK_CREDIT' | 'ADJUSTMENT' | 'WEEKLY_FEE'
  amount: Decimal
  createdAt: string
}
export interface StatementDto { balance: Decimal; history: TransactionDto[] }
export interface CloseDto { weekId: number; status: Status; balance: Decimal; charged: boolean }
export interface RankDto { id: number; name: string; status: Status; learned: Decimal; activeDays: number }
export interface ReportDto {
  learned: Decimal
  activeDays: number
  tickets: number
  totalWeeks: number
  closedWeeks: number
  dailyAverage: Decimal
  weeklyAverage: Decimal
  archiveCredit: Decimal
  balance: Decimal
  daily: { date: string; tickets: number; earned: Decimal }[]
  weekly: { week: WeekDto; earned: Decimal; fee: Decimal; net: Decimal; balance: Decimal }[]
}
