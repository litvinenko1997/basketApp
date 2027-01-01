export function visitValues(data: FormData) {
  const weekdays = data.getAll('weekday').map(String)
  const schedule = String(data.get('schedule') ?? '')
  if (schedule === 'Свои дни недели' && !weekdays.length) throw Error('Выберите дни недели')
  return {
    schedule,
    weekdays,
    hours: String(data.get('hours') ?? ''),
    visitTime: schedule==='По договорённости'?undefined:String(data.get('visitTime')||'10:00'),
 visitType: String(data.get('visitType') || 'Звонок'),
    visitLead: Number(data.get('visitLead') ?? 1),
    visitInterval: data.get('visitInterval') ? Number(data.get('visitInterval')) : undefined,
    visitStart: data.get('visitStart') ? String(data.get('visitStart')) : undefined,
  }
}
