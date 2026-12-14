import { useEffect, useState } from 'react';

export default function App() {
  const [status, setStatus] = useState('loading...');

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/api/health`)
      .then(r => r.json())
      .then(d => setStatus(JSON.stringify(d)))
      .catch(() => setStatus('failed'));
  }, []);

  return (
    <div>
      <h1>Team PulseX</h1>
      <p>{status}</p>
    </div>
  );
}