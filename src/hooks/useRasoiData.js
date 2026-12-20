import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchMenu } from '../api.js';

const REFRESH_AFTER_MS = 60_000; // re-check the menu when the customer comes back to the tab after this long

// Loads menu + site content from GET /api/v1/menu. There is no offline copy of prices: an old price list could
// make orders fail, so when the server cannot be reached the site says so and offers a retry.
export default function useRasoiData() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const loadedAt = useRef(0);
  const hasData = useRef(false);

  const reload = useCallback(() => {
    fetchMenu()
      .then(d => { hasData.current = true; loadedAt.current = Date.now(); setData(d); setError(null); })
      .catch(e => { if (!hasData.current) setError(e); }); // a failed refresh keeps the menu already on screen
  }, []);

  useEffect(() => { reload(); }, [reload]);

  useEffect(() => {
    const onVisible = () => {
      if (!document.hidden && Date.now() - loadedAt.current > REFRESH_AFTER_MS) reload();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [reload]);

  return { data, error, reload };
}
