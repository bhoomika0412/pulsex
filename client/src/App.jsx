import { useEffect, useState } from 'react';

export default function App() {
  const [status, setStatus] = useState('loading...');
  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/api/health`)
      .then(r => r.json())
      .then(d => setStatus(JSON.stringify(d)))
      .catch(() => setStatus('failed'));
  }, []);
  return <h1>{status}</h1>;
}