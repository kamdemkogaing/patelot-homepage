import { useState, useEffect, useRef } from 'react';

const useFetch = (url, options = {}) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const optionsKey = JSON.stringify(options);
  const optionsRef = useRef(options);

  // Keep the original options for fetch while comparing their serialized values.
  useEffect(() => {
    optionsRef.current = options;
  });

  useEffect(() => {
    if (!url) return;

    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(url, optionsRef.current);
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const result = await response.json();
        setData(result);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [url, optionsKey]);

  return { data, loading, error };
};

export default useFetch;