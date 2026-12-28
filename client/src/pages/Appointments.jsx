import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { AppointmentDialog, BookingForm } from '../components/AppointmentForms.jsx';
import Picker, { doctorOption } from '../components/Picker.jsx';
import { Empty, ErrorState, Loading } from '../components/States.jsx';
import {
  addDays,
  addMonths,
  capitalise,
  formatDate,
  formatStatus,
  startOfMonth,
  startOfWeek,
  todayIn,
} from '../format.js';

const VIEWS = ['day', 'week', 'month'];
const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// First and last day to load, and the heading, for each view.
function rangeOf(view, date) {
  if (view === 'day') return { from: date, to: date, title: formatDate(date) };
  if (view === 'week') {
    const from = startOfWeek(date);
    const to = addDays(from, 6);
    const short = { day: 'numeric', month: 'short' };
    return { from, to, title: `${formatDate(from, short)} – ${formatDate(to, { ...short, year: 'numeric' })}` };
  }
  const from = startOfWeek(startOfMonth(date));
  const to = addDays(startOfWeek(addDays(addMonths(date, 1), -1)), 6);
  return { from, to, title: formatDate(date, { month: 'long', year: 'numeric' }) };
}

const step = (view, date, direction) =>
  view === 'month' ? addMonths(date, direction) : addDays(date, direction * (view === 'week' ? 7 : 1));

const daysFrom = (from, to) => {
  const days = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
};

function AppointmentButton({ appointment, onOpen }) {
  return (
    <button className={`appointment ${appointment.status}`} onClick={() => onOpen(appointment)}>
      <strong>
        {appointment.start} {appointment.patient.fullName}
      </strong>
      <div>{appointment.doctor.fullName}</div>
      <div>{formatStatus(appointment.status)}</div>
    </button>
  );
}

function DayView({ items, onOpen }) {
  if (items.length === 0) return <Empty>No appointments on this day.</Empty>;
  return (
    <div className="day">
      {items.map((item) => (
        <AppointmentButton key={item.id} appointment={item} onOpen={onOpen} />
      ))}
    </div>
  );
}

function WeekView({ days, today, items, onOpen }) {
  return (
    <>
      {items.length === 0 && <Empty>No appointments this week.</Empty>}
      <div className="week">
        {days.map((day) => (
          <section key={day} className={day === today ? 'day today' : 'day'}>
            <h3>{formatDate(day, { weekday: 'short', day: 'numeric', month: 'short' })}</h3>
            {items
              .filter((item) => item.date === day)
              .map((item) => (
                <AppointmentButton key={item.id} appointment={item} onOpen={onOpen} />
              ))}
          </section>
        ))}
      </div>
    </>
  );
}

function MonthView({ days, month, today, items, onChoose }) {
  const counts = Object.fromEntries(items.map(({ date, count }) => [date, count]));
  return (
    <>
      {items.length === 0 && <Empty>No appointments this month.</Empty>}
      <div className="month">
        {WEEK_DAYS.map((name) => (
          <div key={name} className="weekday">
            {name}
          </div>
        ))}
        {days.map((day) => (
          <button
            key={day}
            className={[day.slice(0, 7) !== month && 'outside', day === today && 'today'].filter(Boolean).join(' ')}
            aria-label={`${formatDate(day)}, ${counts[day] ?? 0} appointments`}
            onClick={() => onChoose(day)}
          >
            {Number(day.slice(8))}
            {counts[day] && (
              <span className="count">
                {counts[day]}
                <span> booked</span>
              </span>
            )}
          </button>
        ))}
      </div>
    </>
  );
}

export default function Appointments() {
  const { user, timezone } = useAuth();
  const today = todayIn(timezone);
  const [view, setView] = useState('day');
  const [date, setDate] = useState(today);
  const [doctorId, setDoctorId] = useState('');
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true });
  const [dialog, setDialog] = useState(null);
  const [message, setMessage] = useState('');

  const { from, to, title } = rangeOf(view, date);
  const path = `/appointments/${view === 'month' ? 'summary' : 'calendar'}?${new URLSearchParams({ from, to, doctorId })}`;

  useEffect(() => {
    let stale = false;
    setState({ loading: true });
    api(path)
      .then(({ items }) => !stale && setState({ path, items }))
      .catch((error) => !stale && setState({ error: error.message }));
    return () => {
      stale = true;
    };
  }, [path, version]);

  const open = (next) => {
    setMessage('');
    setDialog(next);
  };
  const close = () => setDialog(null);
  const saved = (text, newDate) => {
    close();
    setMessage(text);
    if (newDate) setDate(newDate);
    setVersion((v) => v + 1);
  };

  const body = () => {
    if (state.error) return <ErrorState message={state.error} onRetry={() => setVersion((v) => v + 1)} />;
    // `path` guards against drawing a new view with the previous view's data.
    if (state.loading || state.path !== path) return <Loading />;
    const { items } = state;
    const onOpen = (appointment) => open({ appointment });
    if (view === 'day') return <DayView items={items} onOpen={onOpen} />;
    if (view === 'week') return <WeekView days={daysFrom(from, to)} today={today} items={items} onOpen={onOpen} />;
    return (
      <MonthView
        days={daysFrom(from, to)}
        month={date.slice(0, 7)}
        today={today}
        items={items}
        onChoose={(day) => {
          setDate(day);
          setView('day');
        }}
      />
    );
  };

  return (
    <>
      <div className="page-header">
        <h1>Appointments</h1>
        {user.permissions.includes('appointments:manage') && (
          <button onClick={() => open({ booking: true })}>Book appointment</button>
        )}
      </div>
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      {user.permissions.includes('appointments:view') && (
        <div className="doctor-filter">
          <Picker
            label="Doctor filter"
            path="/appointments/doctors"
            toOption={doctorOption}
            emptyLabel="All doctors"
            value={doctorId}
            onChange={setDoctorId}
          />
        </div>
      )}
      <div className="toolbar">
        <button className="secondary" onClick={() => setDate(step(view, date, -1))}>
          Previous
        </button>
        <button className="secondary" onClick={() => setDate(today)}>
          Today
        </button>
        <button className="secondary" onClick={() => setDate(step(view, date, 1))}>
          Next
        </button>
        <h2>{title}</h2>
        {VIEWS.map((name) => (
          <button
            key={name}
            className={name === view ? 'active' : 'secondary'}
            aria-pressed={name === view}
            onClick={() => setView(name)}
          >
            {capitalise(name)}
          </button>
        ))}
      </div>

      {body()}

      {dialog?.booking && <BookingForm date={date < today ? today : date} onSaved={saved} onClose={close} />}
      {dialog?.appointment && (
        <AppointmentDialog appointment={dialog.appointment} onSaved={saved} onClose={close} />
      )}
    </>
  );
}
