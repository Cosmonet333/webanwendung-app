import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

// Auf dem Server liefert getServerSnapshot den Server-Wert, im Client den Client-Wert,
// ohne setState im Effect (react-hooks/set-state-in-effect).
export function useClientOnlyValue<S, C>(server: S, client: C): S | C {
  return useSyncExternalStore<S | C>(
    subscribe,
    () => client,
    () => server,
  );
}
