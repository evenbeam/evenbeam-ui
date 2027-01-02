import { useLocation } from 'react-router';

/**
 * The secret of an invite or a password link. It is after the # of the address:
 * a browser does not send that part, so no server log or proxy has it.
 */
export function useLinkToken(): string {
  return useLocation().hash.slice(1);
}
