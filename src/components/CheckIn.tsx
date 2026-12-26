import { useState } from 'react';
import { Card, SectionTitle } from './ui';
import { useClasses } from '../lib/classroom';

export default function CheckIn() {
  const { error, send } = useClasses();
  const [pin, setPin] = useState('');
  const [ok, setOk] = useState(false);
  return <Card>
    <SectionTitle>Class check-in</SectionTitle>
    <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); const good = await send('/checkin', 'POST', { pin }); setOk(good); if (good) setPin(''); }}>
      <input className="input" aria-label="Check-in code" placeholder="6-digit code from your faculty" inputMode="numeric" required pattern="\d{6}" value={pin} onChange={(e) => setPin(e.target.value)} />
      <button className="btn">Mark me present</button>
      {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
      {ok && !error && <p role="status" className="text-sm">You are marked present.</p>}
    </form>
  </Card>;
}
