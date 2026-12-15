import { useEffect } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';

export default function QRScanner({ onScan, onClose }) {
  useEffect(() => {
    const scanner = new Html5QrcodeScanner('qr-reader', { fps: 10, qrbox: 250 }, false);
    scanner.render(
      (text) => {
        scanner.clear().catch(() => {});
        onScan(text);
      },
      () => {}
    );
    return () => {
      scanner.clear().catch(() => {});
    };
  }, []);

  return (
    <div className="modal">
      <div className="card" style={{ width: 340 }}>
        <h3>Scan patient QR</h3>
        <div id="qr-reader" />
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}