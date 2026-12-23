import { useCallback, useRef, useState } from 'react';
import { nfcErrorMessage } from '../lib/nfc';

type NfcState = 'idle' | 'requesting_permission' | 'waiting_for_tap' | 'writing' | 'success' | 'error' | 'unsupported';

interface NDEFReaderLike {
  write(message: { records: Array<{ recordType: 'url'; data: string }> }, options?: { signal?: AbortSignal }): Promise<void>;
}

declare global {
  interface Window {
    NDEFReader?: new () => NDEFReaderLike;
  }
}

export function useNfcWriter(onErrorMessage?: (message: string) => void) {
  const [state, setState] = useState<NfcState>('idle');
  const [error, setError] = useState('');
  const controllerRef = useRef<AbortController | null>(null);

  const supported = typeof window !== 'undefined' && 'NDEFReader' in window && Boolean(window.isSecureContext);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setState('idle');
  }, []);

  const writeUrl = useCallback(async (targetUrl: string, isAr: boolean, timeoutMs = 30_000) => {
    if (!supported || !window.NDEFReader) {
      setState('unsupported');
      return false;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
    setError('');
    setState('requesting_permission');
    try {
      const reader = new window.NDEFReader();
      setState('waiting_for_tap');
      await reader.write(
        { records: [{ recordType: 'url', data: targetUrl }] },
        { signal: controller.signal }
      );
      setState('writing');
      setState('success');
      return true;
    } catch (caught) {
      const message = nfcErrorMessage(caught, isAr);
      setError(message);
      onErrorMessage?.(message);
      setState('error');
      return false;
    } finally {
      window.clearTimeout(timeout);
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }, [onErrorMessage, supported]);

  return { state, error, supported, writeUrl, cancel };
}
