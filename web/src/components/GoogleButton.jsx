import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

const SCRIPT_ID = 'google-identity-services';
let gisPromise = null;

function loadGoogleIdentityServices() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gisPromise) return gisPromise;

  gisPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Google script failed')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Google script failed'));
    document.head.appendChild(script);
  });

  return gisPromise;
}

export function GoogleButton({ onCredential, text = 'continue_with', disabled = false }) {
  const { google } = useAuth();
  const containerRef = useRef(null);
  const callbackRef = useRef(onCredential);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  callbackRef.current = onCredential;

  useEffect(() => {
    let active = true;
    if (!google?.enabled || !google.clientId) {
      setReady(false);
      return undefined;
    }

    loadGoogleIdentityServices()
      .then(() => {
        if (!active || !containerRef.current || !window.google?.accounts?.id) return;

        window.google.accounts.id.initialize({
          client_id: google.clientId,
          ux_mode: 'popup',
          auto_select: false,
          cancel_on_tap_outside: true,
          callback: ({ credential }) => {
            if (credential) {
              callbackRef.current?.(credential);
            } else {
              setError('Google did not return a sign-in credential. Please try again.');
            }
          },
        });

        containerRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(containerRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text,
          shape: 'rectangular',
          logo_alignment: 'left',
          width: Math.min(
            400,
            Math.max(260, containerRef.current.parentElement?.clientWidth || 360)
          ),
        });
        setReady(true);
      })
      .catch(() => {
        if (active) setError('Google sign-in could not be loaded. Check your connection.');
      });

    return () => {
      active = false;
    };
  }, [google?.enabled, google?.clientId, text]);

  if (!google?.enabled || !google.clientId) return null;

  return (
    <div className="w-full">
      <div
        ref={containerRef}
        aria-busy={!ready}
        className={disabled ? 'pointer-events-none opacity-60' : undefined}
      />
      {!ready && !error ? (
        <div className="h-11 w-full animate-pulse rounded-xl border border-slate-200 bg-slate-50" />
      ) : null}
      {error ? <p className="mt-2 text-[12px] font-medium text-rose-600">{error}</p> : null}
    </div>
  );
}
