import { today, type AppData } from '../../domain/data'
import { pregnancyTimeline } from '../../domain/pregnancy'
import { cycleEstimate } from '../../domain/preparation'

const countdown = (days: number) => days > 0 ? `${days} days to go` : days === 0 ? 'Today' : `${-days} days ago`

export function PregnancyTimeline({ data, asOf, readOnly = false }: { data: AppData; asOf?: string; readOnly?: boolean }) {
  const [currentDate, setCurrentDate] = useState(today)
  useEffect(() => {
    if (asOf) return
    const timer = setInterval(() => setCurrentDate(today()), 60000)
    return () => clearInterval(timer)
  }, [asOf])
  const date = asOf ?? currentDate
  const timeline = pregnancyTimeline(data, date)
  const cycle = cycleEstimate(data, date)
  return <>
    <h3>Pregnancy timeline</h3>
    <p className="muted">{readOnly ? 'These dates were entered by your partner. Only they can update them.' : 'Click your name at the bottom of the sidebar to set or update these dates in Edit profile.'}</p>
    <div className="stats">
      <div><b>{timeline.startTryingDate ?? 'Not set'}</b><span>Planned start of trying</span>{timeline.tryingCountdownDays !== undefined && <span>{countdown(timeline.tryingCountdownDays)}</span>}</div>
      <div><b>{timeline.plannedConceptionDate ?? 'Not set'}</b><span>Planned conception date</span>{timeline.conceptionCountdownDays !== undefined && <span>{countdown(timeline.conceptionCountdownDays)}</span>}</div>
      {data.kind === 'female' && <div><b>{timeline.lastMenstrualPeriodDate ?? 'Not set'}</b><span>First day of last menstrual period</span></div>}
      <div><b>{timeline.plannedDeliveryDate ?? 'Not available'}</b><span>Planned delivery estimate (conception + 38 weeks)</span></div>
      {data.kind === 'female' && <div><b>{timeline.estimatedDueDate ?? 'Not available'}</b><span>Due-date estimate (last period + 40 weeks)</span></div>}
    </div>
    {cycle?.status === 'estimated' && <p>Estimated fertile window for trying: <b>{cycle.fertileStart} to {cycle.fertileEnd}</b>. Estimated ovulation: {cycle.ovulation}. Calendar estimates cannot confirm ovulation and are not contraception.</p>}
    <p className="muted">A start-trying date alone cannot predict conception or delivery. Planned conception is a goal, not confirmed pregnancy. Last-period dating assumes a typical 28-day cycle; cycle length and ultrasound may change the estimate. Your clinician confirms pregnancy and the due date.</p>
  </>
}
import { useEffect, useState } from 'react'
