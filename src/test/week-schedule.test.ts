import { describe, expect, it } from 'vitest';
import { WEEK_TEMPLATES, applyTemplate, copyToOpenDays, diffWeek, emptyWeek, hoursToWeek, isEditableAsIs, weekToHours } from '@/features/admin/scheduling-utils';
import { nextAppointment, untilLabel } from '@/features/admin/admin-overview';
import { calendarEntry } from '@/features/booking/booking-utils';

const template = (name: string) => { const t = WEEK_TEMPLATES.find(x => x.name === name); if (!t) throw new Error(name); return t; };

describe('quick weekly schedule', () => {
  it('fills Monday to Friday 8:00–18:00 in one step and leaves the weekend closed', () => {
    const rows = weekToHours(applyTemplate(emptyWeek(), template('Lunes a viernes')));
    expect(rows.map(r => r.weekday)).toEqual([1, 2, 3, 4, 5]);
    expect(rows.every(r => r.opens_at === '08:00' && r.closes_at === '18:00')).toBe(true);
  });
  it('fills Monday to Saturday 9:00–19:00', () => {
    const rows = weekToHours(applyTemplate(emptyWeek(), template('Lunes a sábado')));
    expect(rows.map(r => r.weekday)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(rows[0]).toEqual({ weekday: 1, opens_at: '09:00', closes_at: '19:00' });
  });
  it('copies one day to the other open days without opening closed ones', () => {
    const week = applyTemplate(emptyWeek(), template('Lunes a viernes'));
    week.days[1] = { open: true, opens_at: '10:00', closes_at: '16:30' };
    const rows = weekToHours(copyToOpenDays(week, 1));
    expect(rows).toHaveLength(5);
    expect(rows.every(r => r.opens_at === '10:00' && r.closes_at === '16:30')).toBe(true);
  });
  it('splits every open day around the daily break', () => {
    const week = applyTemplate(emptyWeek(), template('Lunes a viernes'));
    week.pause = { on: true, from: '12:00', to: '13:00' };
    const monday = weekToHours(week).filter(r => r.weekday === 1);
    expect(monday).toEqual([{ weekday: 1, opens_at: '08:00', closes_at: '12:00' }, { weekday: 1, opens_at: '13:00', closes_at: '18:00' }]);
  });
  it('rejects a day that closes before it opens and a break that ends before it starts', () => {
    const week = applyTemplate(emptyWeek(), template('Lunes a viernes'));
    week.days[2] = { open: true, opens_at: '18:00', closes_at: '08:00' };
    expect(() => weekToHours(week)).toThrow(/Martes/);
    const paused = applyTemplate(emptyWeek(), template('Lunes a viernes'));
    paused.pause = { on: true, from: '13:00', to: '12:00' };
    expect(() => weekToHours(paused)).toThrow(/descanso/);
  });
  it('takes the break out of a day even when it starts before opening, and rejects a day it covers entirely', () => {
    const week = emptyWeek();
    week.days[1] = { open: true, opens_at: '13:00', closes_at: '18:00' };
    week.days[2] = { open: true, opens_at: '15:00', closes_at: '18:00' };
    week.pause = { on: true, from: '12:00', to: '14:00' };
    expect(weekToHours(week)).toEqual([{ weekday: 1, opens_at: '14:00', closes_at: '18:00' }, { weekday: 2, opens_at: '15:00', closes_at: '18:00' }]);
    week.days[3] = { open: true, opens_at: '12:30', closes_at: '13:30' };
    expect(() => weekToHours(week)).toThrow(/Miércoles/);
  });
  it('flags a saved week whose days have different breaks so it is not rewritten silently', () => {
    expect(isEditableAsIs([{ weekday: 1, opens_at: '09:00:00', closes_at: '12:00:00' }, { weekday: 1, opens_at: '13:00:00', closes_at: '18:00:00' }, { weekday: 2, opens_at: '09:00:00', closes_at: '18:00:00' }])).toBe(false);
    expect(isEditableAsIs([{ weekday: 1, opens_at: '09:00:00', closes_at: '12:00:00' }, { weekday: 1, opens_at: '13:00:00', closes_at: '18:00:00' }, { weekday: 2, opens_at: '09:00:00', closes_at: '12:00:00' }, { weekday: 2, opens_at: '13:00:00', closes_at: '18:00:00' }])).toBe(true);
    expect(isEditableAsIs([])).toBe(true);
  });
  it('reads saved hours back, including the break', () => {
    const week = hoursToWeek([{ weekday: 1, opens_at: '08:00:00', closes_at: '12:00:00' }, { weekday: 1, opens_at: '13:00:00', closes_at: '18:00:00' }]);
    expect(week.days[1]).toEqual({ open: true, opens_at: '08:00', closes_at: '18:00' });
    expect(week.pause).toEqual({ on: true, from: '12:00', to: '13:00' });
    expect(week.days[0]?.open).toBe(false);
  });
  it('keeps unchanged ranges and only adds or removes what differs', () => {
    const existing = [{ id: 'a', weekday: 1, opens_at: '08:00:00', closes_at: '18:00:00' }, { id: 'b', weekday: 6, opens_at: '09:00:00', closes_at: '13:00:00' }];
    const diff = diffWeek(existing, [{ weekday: 1, opens_at: '08:00', closes_at: '18:00' }, { weekday: 2, opens_at: '08:00', closes_at: '18:00' }]);
    expect(diff).toEqual({ add: [{ weekday: 2, opens_at: '08:00', closes_at: '18:00' }], keep: ['a'], remove: ['b'] });
  });
});

describe('next appointment', () => {
  const now = Date.parse('2026-12-16T15:00:00Z');
  it('is the soonest upcoming one, skipping past, cancelled and completed appointments', () => {
    const rows = [
      { id: 'past', start_at: '2026-12-16T14:00:00Z', status: 'confirmed' },
      { id: 'cancelled', start_at: '2026-12-16T15:10:00Z', status: 'cancelled' },
      { id: 'later', start_at: '2026-12-17T15:00:00Z', status: 'confirmed' },
      { id: 'soon', start_at: '2026-12-16T15:20:00Z', status: 'pending_verification' },
    ];
    expect(nextAppointment(rows, now)?.id).toBe('soon');
    expect(nextAppointment([], now)).toBeNull();
  });
  it('says how long is left', () => {
    expect(untilLabel('2026-12-16T15:20:00Z', now)).toBe('en 20 min');
    expect(untilLabel('2026-12-16T17:30:00Z', now)).toBe('en 2 h 30 min');
    expect(untilLabel('2026-12-18T16:00:00Z', now)).toBe('en 2 días');
  });
});

describe('calendar entry for the client', () => {
  it('carries the appointment time and title, in UTC', () => {
    const entry = calendarEntry({ id: 'abc', title: 'Cita en Estudio', start: '2026-12-17T14:00:00.000Z', end: '2026-12-17T14:45:00.000Z' });
    expect(new URL(entry.google).searchParams.get('dates')).toBe('20261217T140000Z/20261217T144500Z');
    expect(new URL(entry.google).searchParams.get('text')).toBe('Cita en Estudio');
    expect(entry.ics).toContain('DTSTART:20261217T140000Z');
    expect(entry.ics).toContain('DTEND:20261217T144500Z');
  });
});
